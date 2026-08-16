import { ROLES } from '@sistema-tutorias/shared';

import { prisma } from './prisma';

/** Carrera que coordina un usuario, o null si no coordina ninguna. */
export async function obtenerCarreraCoordinada(
  userId: string,
): Promise<{ id: string; nombre: string } | null> {
  const carrera = await prisma.carrera.findFirst({
    where: { coordinadorUserId: userId },
    select: { id: true, nombre: true },
  });
  return carrera;
}

/** Devuelve el id de la carrera que coordina el ejecutor, o null si no es Coordinador de Carrera. */
export async function getAlcanceCarrera(userId: string, roles: string[]): Promise<string | null> {
  if (!roles.includes(ROLES.COORDINADOR_CARRERA)) {
    return null;
  }
  const carrera = await prisma.carrera.findFirst({
    where: { coordinadorUserId: userId },
    select: { id: true },
  });
  return carrera?.id ?? null;
}
