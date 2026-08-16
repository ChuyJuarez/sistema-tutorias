import { redis } from './redis';

const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const PW_RESET_TTL_SECONDS = 30 * 60;

function refreshKey(jti: string): string {
  return `refresh_session:${jti}`;
}

function userSessionsKey(userId: string): string {
  return `refresh_user_sessions:${userId}`;
}

function pwResetKey(jti: string): string {
  return `password_reset:${jti}`;
}

/** Guarda la sesión de refresh token activa (whitelist para rotación/revocación). */
export async function storeRefreshSession(jti: string, userId: string): Promise<void> {
  await redis.set(refreshKey(jti), userId, 'EX', REFRESH_TTL_SECONDS);
  await redis.sadd(userSessionsKey(userId), jti);
  await redis.expire(userSessionsKey(userId), REFRESH_TTL_SECONDS);
}

export async function getRefreshSessionUserId(jti: string): Promise<string | null> {
  return redis.get(refreshKey(jti));
}

export async function revokeRefreshSession(jti: string): Promise<void> {
  const userId = await redis.get(refreshKey(jti));
  await redis.del(refreshKey(jti));
  if (userId) {
    await redis.srem(userSessionsKey(userId), jti);
  }
}

/** Revoca todas las sesiones de refresh token de un usuario (ej. tras restablecer contraseña). */
export async function revokeAllUserSessions(userId: string): Promise<void> {
  const jtis = await redis.smembers(userSessionsKey(userId));
  if (jtis.length > 0) {
    await redis.del(jtis.map((j) => refreshKey(j)));
  }
  await redis.del(userSessionsKey(userId));
}

export async function storePasswordResetToken(jti: string, email: string): Promise<void> {
  await redis.set(pwResetKey(jti), email, 'EX', PW_RESET_TTL_SECONDS);
}

/** Consume (elimina) el token de restablecimiento y devuelve el correo asociado. */
export async function consumePasswordResetToken(jti: string): Promise<string | null> {
  const email = await redis.get(pwResetKey(jti));
  if (email) {
    await redis.del(pwResetKey(jti));
  }
  return email;
}
