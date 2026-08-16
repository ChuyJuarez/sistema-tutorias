import crypto from 'node:crypto';

import type { Response } from 'express';
import type { RequestHandler } from 'express';

import {
  ChangePasswordSchema,
  ForgotPasswordSchema,
  LoginSchema,
  ResetPasswordSchema,
} from '@sistema-tutorias/shared';

import { sendMail } from '../../lib/email';
import { HttpError } from '../../lib/http-error';
import { hashPassword, verifyPassword } from '../../lib/passwords';
import { prisma, userAuthInclude } from '../../lib/prisma';
import {
  consumePasswordResetToken,
  getRefreshSessionUserId,
  revokeRefreshSession,
  storePasswordResetToken,
  storeRefreshSession,
} from '../../lib/session-store';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/tokens';
import { buildAuthMe } from './auth.service';

const REFRESH_COOKIE = 'refresh_token';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function setRefreshCookie(res: Response, token: string): void {
  // COOKIE_SECURE permite sobreescribir el valor por defecto (seguro en producción).
  // Detrás de un proxy HTTPS el cookie debe marcarse Secure; en pruebas locales por
  // http se puede forzar a false.
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_TTL_MS,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, sameSite: 'lax', path: '/' });
}

function getRefreshCookie(req: Parameters<RequestHandler>[0]): string | undefined {
  return req.cookies?.[REFRESH_COOKIE] as string | undefined;
}

/**
 * Obtiene el refresh token de la petición: body (`refreshToken`), header
 * `x-refresh-token` (usado por la app móvil, que no maneja cookies) o cookie.
 */
function obtenerRefreshToken(req: Parameters<RequestHandler>[0]): string | undefined {
  const delBody = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
  if (delBody) {
    return delBody;
  }
  const delHeader = req.headers['x-refresh-token'] as string | undefined;
  if (delHeader) {
    return delHeader;
  }
  return getRefreshCookie(req);
}

export const login: RequestHandler = async (req, res, next) => {
  try {
    const input = LoginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: userAuthInclude,
    });
    if (!user || !user.activo) {
      throw new HttpError(401, 'Credenciales inválidas');
    }
    const passwordOk = await verifyPassword(input.password, user.passwordHash);
    if (!passwordOk) {
      throw new HttpError(401, 'Credenciales inválidas');
    }

    const accessToken = signAccessToken({ sub: user.id, email: user.email });
    const jti = crypto.randomUUID();
    const refreshToken = signRefreshToken({ sub: user.id, jti });
    await storeRefreshSession(jti, user.id);
    setRefreshCookie(res, refreshToken);

    res.json({ accessToken, refreshToken, user: await buildAuthMe(user) });
  } catch (err) {
    next(err);
  }
};

export const refresh: RequestHandler = async (req, res, next) => {
  try {
    const token = obtenerRefreshToken(req);
    if (!token) {
      throw new HttpError(401, 'No hay refresh token');
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new HttpError(401, 'Refresh token inválido o expirado');
    }

    const userId = await getRefreshSessionUserId(payload.jti);
    if (!userId || userId !== payload.sub) {
      throw new HttpError(401, 'Sesión revocada o inexistente');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.activo) {
      throw new HttpError(401, 'Usuario no encontrado o inactivo');
    }

    // Rotación: se revoca el token actual y se emite uno nuevo.
    await revokeRefreshSession(payload.jti);
    const newJti = crypto.randomUUID();
    const newRefreshToken = signRefreshToken({ sub: user.id, jti: newJti });
    await storeRefreshSession(newJti, user.id);
    setRefreshCookie(res, newRefreshToken);

    res.json({
      accessToken: signAccessToken({ sub: user.id, email: user.email }),
      refreshToken: newRefreshToken,
    });
  } catch (err) {
    next(err);
  }
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    const token = obtenerRefreshToken(req);
    if (token) {
      try {
        const payload = verifyRefreshToken(token);
        await revokeRefreshSession(payload.jti);
      } catch {
        // Token inválido o ya revocado: se limpia la cookie de todas formas.
      }
    }
    clearRefreshCookie(res);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

export const me: RequestHandler = async (req, res, next) => {
  try {
    const auth = req.auth;
    if (!auth) {
      throw new HttpError(401, 'No autenticado');
    }
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      include: userAuthInclude,
    });
    if (!user) {
      throw new HttpError(401, 'Usuario no encontrado');
    }
    res.json(await buildAuthMe(user));
  } catch (err) {
    next(err);
  }
};

export const forgotPassword: RequestHandler = async (req, res, next) => {
  try {
    const { email } = ForgotPasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const jti = crypto.randomUUID();
      await storePasswordResetToken(jti, email);
      const baseUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
      const link = `${baseUrl}/reset-password?token=${jti}`;
      await sendMail({
        to: email,
        subject: 'Restablecimiento de contraseña',
        html: `<p>Para restablecer tu contraseña ingresa a: <a href="${link}">${link}</a></p><p>El enlace es válido por 30 minutos.</p>`,
      });
    }

    res.json({
      message: 'Si el correo existe, recibirás un enlace para restablecer la contraseña.',
    });
  } catch (err) {
    next(err);
  }
};

export const resetPassword: RequestHandler = async (req, res, next) => {
  try {
    const { token, password } = ResetPasswordSchema.parse(req.body);

    const email = await consumePasswordResetToken(token);
    if (!email) {
      throw new HttpError(400, 'Token inválido o expirado');
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new HttpError(400, 'Usuario no encontrado');
    }

    const passwordHash = await hashPassword(password);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, debeCambiarPassword: false },
    });

    res.json({ message: 'Contraseña restablecida correctamente.' });
  } catch (err) {
    next(err);
  }
};

export const changePassword: RequestHandler = async (req, res, next) => {
  try {
    const auth = req.auth;
    if (!auth) {
      throw new HttpError(401, 'No autenticado');
    }
    const input = ChangePasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!user) {
      throw new HttpError(404, 'Usuario no encontrado');
    }
    const passwordOk = await verifyPassword(input.passwordActual, user.passwordHash);
    if (!passwordOk) {
      throw new HttpError(400, 'La contraseña actual es incorrecta');
    }

    const passwordHash = await hashPassword(input.passwordNueva);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, debeCambiarPassword: false },
    });

    res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (err) {
    next(err);
  }
};
