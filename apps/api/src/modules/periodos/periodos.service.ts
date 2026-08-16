import {
  ESTADO_ALUMNO,
  ESTADO_PERIODO,
  type PeriodoCreateInput,
  type PeriodoUpdateInput,
} from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

export const selectPeriodo = {
  id: true,
  nombre: true,
  fechaInicio: true,
  fechaFin: true,
  estado: true,
  avanceSemestreEjecutado: true,
} as const;

export async function listarPeriodos(estado?: string) {
  return prisma.periodoAcademico.findMany({
    where: estado ? { estado } : {},
    select: selectPeriodo,
    orderBy: { fechaInicio: 'desc' },
  });
}

export async function crearPeriodo(input: PeriodoCreateInput) {
  const existe = await prisma.periodoAcademico.findUnique({ where: { nombre: input.nombre } });
  if (existe) {
    throw new HttpError(409, 'Ya existe un periodo con ese nombre');
  }
  return prisma.periodoAcademico.create({
    data: { nombre: input.nombre, fechaInicio: input.fechaInicio, fechaFin: input.fechaFin },
    select: selectPeriodo,
  });
}

export async function editarPeriodo(id: string, input: PeriodoUpdateInput) {
  const periodo = await prisma.periodoAcademico.findUnique({ where: { id } });
  if (!periodo) {
    throw new HttpError(404, 'Periodo no encontrado');
  }
  if (periodo.estado === ESTADO_PERIODO.ACTIVO) {
    throw new HttpError(409, 'No se puede editar un periodo activo');
  }
  if (input.nombre && input.nombre !== periodo.nombre) {
    const existe = await prisma.periodoAcademico.findUnique({ where: { nombre: input.nombre } });
    if (existe) {
      throw new HttpError(409, 'Ya existe un periodo con ese nombre');
    }
  }
  return prisma.periodoAcademico.update({
    where: { id },
    data: { nombre: input.nombre, fechaInicio: input.fechaInicio, fechaFin: input.fechaFin },
    select: selectPeriodo,
  });
}

/**
 * Activa un periodo (cerrando el periodo activo anterior) y ejecuta el avance de semestre.
 * Idempotente: si el periodo ya fue activado y su avance ya se ejecutó, no vuelve a incrementar.
 */
export async function activarPeriodo(id: string) {
  const periodo = await prisma.periodoAcademico.findUnique({ where: { id } });
  if (!periodo) {
    throw new HttpError(404, 'Periodo no encontrado');
  }
  if (periodo.estado === ESTADO_PERIODO.CERRADO) {
    throw new HttpError(409, 'Un periodo cerrado no puede activarse');
  }

  if (periodo.estado === ESTADO_PERIODO.ACTIVO && periodo.avanceSemestreEjecutado) {
    return { actualizados: 0, yaEjecutado: true, periodo };
  }

  const res = await prisma.$transaction(async (tx) => {
    await tx.periodoAcademico.updateMany({
      where: { estado: ESTADO_PERIODO.ACTIVO, id: { not: id } },
      data: { estado: ESTADO_PERIODO.CERRADO },
    });
    const incrementado = await tx.alumno.updateMany({
      where: { estado: ESTADO_ALUMNO.ACTIVO },
      data: { semestre: { increment: 1 } },
    });
    const actualizado = await tx.periodoAcademico.update({
      where: { id },
      data: { estado: ESTADO_PERIODO.ACTIVO, avanceSemestreEjecutado: true },
      select: selectPeriodo,
    });
    return { actualizados: incrementado.count, periodo: actualizado };
  });

  return res;
}

/** Activa automáticamente los periodos planeados cuya fecha de inicio ya llegó (job). */
export async function activarPeriodosVencidos() {
  const pendientes = await prisma.periodoAcademico.findMany({
    where: { estado: ESTADO_PERIODO.PLANEADO, fechaInicio: { lte: new Date() } },
    select: { id: true, nombre: true },
    orderBy: { fechaInicio: 'asc' },
  });

  const activados: Array<{ id: string; nombre: string; actualizados: number }> = [];
  for (const p of pendientes) {
    const res = await activarPeriodo(p.id);
    activados.push({ id: p.id, nombre: p.nombre, actualizados: res.actualizados });
  }
  return activados;
}
