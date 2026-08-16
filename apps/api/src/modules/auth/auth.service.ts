import type { AuthMeResponse } from '@sistema-tutorias/shared';

import { prisma, type UserWithAuth } from '../../lib/prisma';

/** Construye la respuesta pública de autenticación a partir de un usuario con sus roles y permisos. */
export async function buildAuthMe(user: UserWithAuth): Promise<AuthMeResponse> {
  const [carreraCoordinada, alumno] = await Promise.all([
    prisma.carrera.findFirst({
      where: { coordinadorUserId: user.id },
      select: { id: true, nombre: true },
    }),
    prisma.alumno.findFirst({ where: { userId: user.id }, select: { id: true } }),
  ]);

  return {
    id: user.id,
    email: user.email,
    nombre: user.nombre,
    apellidos: user.apellidos,
    activo: user.activo,
    debeCambiarPassword: user.debeCambiarPassword,
    roles: user.roles.map((ur) => ({ id: ur.role.id, nombre: ur.role.nombre })),
    permisos: [
      ...new Set(
        user.roles.flatMap((ur) =>
          ur.role.permissions.map((rp) => `${rp.permission.recurso}.${rp.permission.accion}`),
        ),
      ),
    ],
    carreraCoordinada,
    alumnoId: alumno?.id ?? null,
  };
}
