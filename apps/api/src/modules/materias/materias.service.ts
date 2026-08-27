import {
  ROLES,
  type ListaMateriasQuery,
  type MateriaCreateInput,
  type MateriaInfo,
  type MateriaUpdateInput,
} from '@sistema-tutorias/shared';

import type { Prisma } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const selectMateria = {
  id: true,
  nombre: true,
  carreraId: true,
  nombreMaestroEncargado: true,
  activa: true,
  createdAt: true,
  carrera: { select: { id: true, nombre: true } },
} satisfies Prisma.MateriaSelect;

type MateriaRow = Prisma.MateriaGetPayload<{ select: typeof selectMateria }>;

function mapear(m: MateriaRow): MateriaInfo {
  return {
    id: m.id,
    nombre: m.nombre,
    carreraId: m.carreraId,
    nombreMaestroEncargado: m.nombreMaestroEncargado,
    activa: m.activa,
    createdAt: m.createdAt.toISOString(),
    carrera: m.carrera,
  };
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

async function verificarCarreraExiste(carreraId: string): Promise<void> {
  const carrera = await prisma.carrera.findUnique({
    where: { id: carreraId },
    select: { id: true },
  });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
}

/** Un Coordinador de Carrera solo gestiona materias de su propia carrera. */
async function verificarAccesoGestion(carreraId: string, ejecutor: EjecutorContext): Promise<void> {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  if (alcance && !esAdminGlobal(ejecutor.roles) && alcance !== carreraId) {
    throw new HttpError(403, 'No puedes gestionar materias de otra carrera');
  }
}

async function buscarMateriaEnCarrera(carreraId: string, materiaId: string) {
  const materia = await prisma.materia.findUnique({ where: { id: materiaId } });
  if (!materia || materia.carreraId !== carreraId) {
    throw new HttpError(404, 'Materia no encontrada en esta carrera');
  }
  return materia;
}

export async function listarMaterias(carreraId: string, query: ListaMateriasQuery) {
  await verificarCarreraExiste(carreraId);

  const where: Prisma.MateriaWhereInput = { carreraId };
  if (query.activa === 'true') {
    where.activa = true;
  } else if (query.activa === 'false') {
    where.activa = false;
  }
  if (query.q) {
    where.nombre = { contains: query.q, mode: 'insensitive' };
  }

  const materias = await prisma.materia.findMany({
    where,
    select: selectMateria,
    orderBy: { nombre: 'asc' },
  });
  return materias.map(mapear);
}

export async function crearMateria(
  carreraId: string,
  input: MateriaCreateInput,
  ejecutor: EjecutorContext,
) {
  await verificarCarreraExiste(carreraId);
  await verificarAccesoGestion(carreraId, ejecutor);

  const existe = await prisma.materia.findFirst({
    where: { carreraId, nombre: { equals: input.nombre, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existe) {
    throw new HttpError(409, `Ya existe la materia "${input.nombre}" en esta carrera`);
  }

  const materia = await prisma.materia.create({
    data: {
      carreraId,
      nombre: input.nombre,
      nombreMaestroEncargado: input.nombreMaestroEncargado ?? null,
    },
    select: selectMateria,
  });
  return mapear(materia);
}

export async function editarMateria(
  carreraId: string,
  materiaId: string,
  input: MateriaUpdateInput,
  ejecutor: EjecutorContext,
) {
  await verificarCarreraExiste(carreraId);
  const materia = await buscarMateriaEnCarrera(carreraId, materiaId);
  await verificarAccesoGestion(carreraId, ejecutor);

  if (input.nombre && input.nombre !== materia.nombre) {
    const existe = await prisma.materia.findFirst({
      where: {
        carreraId,
        nombre: { equals: input.nombre, mode: 'insensitive' },
        NOT: { id: materiaId },
      },
      select: { id: true },
    });
    if (existe) {
      throw new HttpError(409, `Ya existe la materia "${input.nombre}" en esta carrera`);
    }
  }

  const editada = await prisma.materia.update({
    where: { id: materiaId },
    data: {
      nombre: input.nombre,
      nombreMaestroEncargado: input.nombreMaestroEncargado,
      activa: input.activa,
    },
    select: selectMateria,
  });
  return mapear(editada);
}

export async function eliminarMateria(
  carreraId: string,
  materiaId: string,
  ejecutor: EjecutorContext,
) {
  await verificarCarreraExiste(carreraId);
  await buscarMateriaEnCarrera(carreraId, materiaId);
  await verificarAccesoGestion(carreraId, ejecutor);

  const conCalificaciones = await prisma.calificacion.count({ where: { materiaId } });
  if (conCalificaciones > 0) {
    throw new HttpError(
      409,
      'No se puede eliminar: la materia tiene calificaciones registradas. Desactívala en su lugar.',
    );
  }

  await prisma.materia.delete({ where: { id: materiaId } });
}
