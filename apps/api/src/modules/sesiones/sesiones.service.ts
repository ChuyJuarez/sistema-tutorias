import {
  ROLES,
  type SesionCreateInput,
  type SesionTutoriaInfo,
  type SesionUpdateInput,
} from '@sistema-tutorias/shared';

import type { Prisma } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const selectSesion = {
  id: true,
  alumnoId: true,
  tutorId: true,
  fecha: true,
  modalidad: true,
  motivo: true,
  notas: true,
  planSeguimiento: true,
  proximaCitaFecha: true,
  createdAt: true,
  alumno: {
    select: {
      id: true,
      matricula: true,
      user: { select: { id: true, email: true, nombre: true, apellidos: true } },
    },
  },
  tutor: { select: { id: true, email: true, nombre: true, apellidos: true } },
} satisfies Prisma.SesionTutoriaSelect;

type SesionRow = Prisma.SesionTutoriaGetPayload<{ select: typeof selectSesion }>;

function mapear(s: SesionRow): SesionTutoriaInfo {
  return {
    id: s.id,
    alumnoId: s.alumnoId,
    tutorId: s.tutorId,
    fecha: s.fecha.toISOString(),
    modalidad: s.modalidad,
    motivo: s.motivo,
    notas: s.notas,
    planSeguimiento: s.planSeguimiento,
    proximaCitaFecha: s.proximaCitaFecha ? s.proximaCitaFecha.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
    alumno: s.alumno,
    tutor: s.tutor,
  };
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

export interface ListaSesionesParams {
  page: number;
  pageSize: number;
  alumnoId?: string;
  tutorId?: string;
  carrera?: string;
  desde?: Date;
  hasta?: Date;
}

export async function listarSesiones(params: ListaSesionesParams, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esTutor = ejecutor.roles.includes(ROLES.TUTOR);

  const ands: Prisma.SesionTutoriaWhereInput[] = [];
  if (alcance) {
    ands.push({ alumno: { carreraId: alcance } });
  } else if (!esAdminGlobal(ejecutor.roles) && esTutor) {
    ands.push({ tutorId: ejecutor.id });
  }
  if (params.carrera) {
    if (alcance && params.carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    ands.push({ alumno: { carreraId: params.carrera } });
  }
  if (params.tutorId) {
    ands.push({ tutorId: params.tutorId });
  }
  if (params.alumnoId) {
    ands.push({ alumnoId: params.alumnoId });
  }
  if (params.desde) {
    ands.push({ fecha: { gte: params.desde } });
  }
  if (params.hasta) {
    ands.push({ fecha: { lte: params.hasta } });
  }
  const where = ands.length > 0 ? { AND: ands } : {};

  const [items, total] = await Promise.all([
    prisma.sesionTutoria.findMany({
      where,
      select: selectSesion,
      orderBy: { fecha: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
    prisma.sesionTutoria.count({ where }),
  ]);

  return { items: items.map(mapear), total, page: params.page, pageSize: params.pageSize };
}

export async function crearSesion(input: SesionCreateInput, ejecutor: EjecutorContext) {
  const alumno = await prisma.alumno.findUnique({ where: { id: input.alumnoId } });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }

  const esAdmin = esAdminGlobal(ejecutor.roles);
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;
  if (!esAdmin && !esTutorAsignado) {
    throw new HttpError(403, 'Solo puedes registrar sesiones de tus alumnos asignados');
  }

  const creada = await prisma.sesionTutoria.create({
    data: {
      alumnoId: alumno.id,
      tutorId: ejecutor.id,
      fecha: input.fecha,
      modalidad: input.modalidad,
      motivo: input.motivo,
      notas: input.notas,
      planSeguimiento: input.planSeguimiento,
      proximaCitaFecha: input.proximaCitaFecha ?? null,
    },
    select: selectSesion,
  });
  return mapear(creada);
}

export async function editarSesion(
  id: string,
  input: SesionUpdateInput,
  ejecutor: EjecutorContext,
) {
  const sesion = await prisma.sesionTutoria.findUnique({ where: { id } });
  if (!sesion) {
    throw new HttpError(404, 'Sesión no encontrada');
  }
  if (!esAdminGlobal(ejecutor.roles) && sesion.tutorId !== ejecutor.id) {
    throw new HttpError(403, 'Solo puedes editar tus propias sesiones');
  }

  const editada = await prisma.sesionTutoria.update({
    where: { id },
    data: {
      fecha: input.fecha,
      modalidad: input.modalidad,
      motivo: input.motivo,
      notas: input.notas,
      planSeguimiento: input.planSeguimiento,
      proximaCitaFecha: input.proximaCitaFecha,
    },
    select: selectSesion,
  });
  return mapear(editada);
}

export async function eliminarSesion(id: string, ejecutor: EjecutorContext) {
  const sesion = await prisma.sesionTutoria.findUnique({ where: { id } });
  if (!sesion) {
    throw new HttpError(404, 'Sesión no encontrada');
  }
  if (!esAdminGlobal(ejecutor.roles) && sesion.tutorId !== ejecutor.id) {
    throw new HttpError(403, 'Solo puedes eliminar tus propias sesiones');
  }
  await prisma.sesionTutoria.delete({ where: { id } });
}

/** Historial de sesiones de un alumno, con autorización contextual (alumno, tutor asignado, CC, admin/CG). */
export async function historialPorAlumno(
  alumnoParam: string,
  page: number,
  pageSize: number,
  ejecutor: EjecutorContext,
) {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: alumnoParam }, { userId: alumnoParam }] },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }

  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;
  const esElAlumno = alumno.userId === ejecutor.id;
  const esCC = alcance === alumno.carreraId;
  if (!esAdminGlobal(ejecutor.roles) && !esTutorAsignado && !esElAlumno && !esCC) {
    throw new HttpError(403, 'No tienes acceso a las sesiones de este alumno');
  }

  const where = { alumnoId: alumno.id };
  const [items, total] = await Promise.all([
    prisma.sesionTutoria.findMany({
      where,
      select: selectSesion,
      orderBy: { fecha: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.sesionTutoria.count({ where }),
  ]);
  return { items: items.map(mapear), total, page, pageSize };
}

export async function alumnosSinSesion(
  dias: number,
  carrera: string | undefined,
  ejecutor: EjecutorContext,
) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  let carreraFilter = carrera;
  if (alcance) {
    if (carrera && carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const umbral = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

  const alumnos = await prisma.alumno.findMany({
    where: {
      estado: 'activo',
      tutorUserId: { not: null },
      ...(carreraFilter ? { carreraId: carreraFilter } : {}),
      NOT: { sesiones: { some: { fecha: { gte: umbral } } } },
    },
    include: {
      user: { select: { id: true, email: true, nombre: true, apellidos: true } },
      carrera: { select: { id: true, nombre: true } },
      tutor: { select: { id: true, email: true, nombre: true, apellidos: true } },
      sesiones: { orderBy: { fecha: 'desc' }, take: 1 },
    },
    orderBy: { matricula: 'asc' },
  });

  return alumnos.map((a) => ({
    alumnoId: a.id,
    matricula: a.matricula,
    semestre: a.semestre,
    estado: a.estado,
    nombre: a.user.nombre,
    apellidos: a.user.apellidos,
    email: a.user.email,
    carrera: a.carrera,
    tutor: a.tutor,
    ultimaSesionFecha: a.sesiones[0]?.fecha.toISOString() ?? null,
  }));
}

export async function resumenPorTutor(carrera: string | undefined, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  let carreraFilter = carrera;
  if (alcance) {
    if (carrera && carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const grupos = await prisma.sesionTutoria.groupBy({
    by: ['tutorId'],
    where: carreraFilter ? { alumno: { carreraId: carreraFilter } } : {},
    _count: { _all: true },
  });

  const tutorIds = grupos.map((g) => g.tutorId);
  const tutores = await prisma.user.findMany({
    where: { id: { in: tutorIds } },
    select: { id: true, nombre: true, apellidos: true },
  });
  const tutoresMap = new Map(tutores.map((t) => [t.id, t]));

  return grupos
    .map((g) => {
      const t = tutoresMap.get(g.tutorId);
      return {
        tutorId: g.tutorId,
        tutorNombre: t ? `${t.nombre} ${t.apellidos}` : 'Desconocido',
        total: g._count._all,
      };
    })
    .sort((a, b) => b.total - a.total);
}
