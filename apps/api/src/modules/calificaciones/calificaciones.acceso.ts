import { ROLES } from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

export interface AlumnoBase {
  id: string;
  userId: string;
  carreraId: string;
  tutorUserId: string | null;
}

export interface AccesoCalificaciones {
  puedeLeer: boolean;
  puedeEditar: boolean;
  esAdminGlobal: boolean;
  esCC: boolean;
  esTutorAsignado: boolean;
  esElAlumno: boolean;
}

/**
 * Escalera de acceso a calificaciones de un alumno (más estricta que el historial:
 * un Tutor SOLO ve/edita a sus tutorados asignados, no a alumnos de su misma carrera):
 * - Tutor: solo alumnos con `tutorUserId === ejecutor.id`.
 * - Coordinador de Carrera: cualquier alumno de su carrera.
 * - Coordinador General / Admin: cualquier alumno.
 * - Alumno: solo lectura de sus propias calificaciones.
 */
export async function resolverAccesoCalificaciones(
  alumno: AlumnoBase,
  ejecutor: EjecutorContext,
): Promise<AccesoCalificaciones> {
  const roles = new Set(ejecutor.roles);
  const esAdminGlobal = roles.has(ROLES.ADMIN) || roles.has(ROLES.COORDINADOR_GENERAL);
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esCC = alcance === alumno.carreraId;
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;
  const esElAlumno = alumno.userId === ejecutor.id;

  const puedeEditar = esAdminGlobal || esCC || esTutorAsignado;
  const puedeLeer = puedeEditar || esElAlumno;

  return { puedeLeer, puedeEditar, esAdminGlobal, esCC, esTutorAsignado, esElAlumno };
}

/** Busca un alumno por id o userId y lo devuelve con los campos del acceso. */
export async function buscarAlumnoBase(param: string): Promise<AlumnoBase> {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: param }, { userId: param }] },
    select: { id: true, userId: true, carreraId: true, tutorUserId: true },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }
  return alumno;
}
