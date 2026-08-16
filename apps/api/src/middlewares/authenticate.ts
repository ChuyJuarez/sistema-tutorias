import type { RequestHandler } from 'express';

import { HttpError } from '../lib/http-error';
import { prisma, userAuthInclude } from '../lib/prisma';
import { verifyAccessToken, type AccessTokenPayload } from '../lib/tokens';

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    const token =
      header && header.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    if (!token) {
      throw new HttpError(401, 'No autorizado: falta el token');
    }

    let payload: AccessTokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new HttpError(401, 'Token inválido o expirado');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: userAuthInclude,
    });
    if (!user || !user.activo) {
      throw new HttpError(401, 'Usuario no encontrado o inactivo');
    }

    req.auth = {
      user: {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        apellidos: user.apellidos,
        activo: user.activo,
        debeCambiarPassword: user.debeCambiarPassword,
      },
      roles: user.roles.map((ur) => ({ id: ur.role.id, nombre: ur.role.nombre })),
      permisos: [
        ...new Set(
          user.roles.flatMap((ur) =>
            ur.role.permissions.map((rp) => `${rp.permission.recurso}.${rp.permission.accion}`),
          ),
        ),
      ],
    };
    next();
  } catch (err) {
    next(err);
  }
};
