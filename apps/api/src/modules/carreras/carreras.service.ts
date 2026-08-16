import { ROLES, type CarreraCreateInput, type CarreraUpdateInput } from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

const selectCarrera = {
  id: true,
  nombre: true,
  facultad: true,
  activa: true,
  coordinadorUserId: true,
  coordinador: { select: { id: true, email: true, nombre: true, apellidos: true } },
  _count: { select: { alumnos: true } },
} as const;

export interface EjecutorContext {
  id: string;
  roles: string[];
}

export async function listarCarreras(ejecutor: EjecutorContext) {
  const esCoordinadorCarrera = ejecutor.roles.includes(ROLES.COORDINADOR_CARRERA);
  const esAdminGlobal =
    ejecutor.roles.includes(ROLES.ADMIN) || ejecutor.roles.includes(ROLES.COORDINADOR_GENERAL);

  if (esCoordinadorCarrera) {
    return prisma.carrera.findMany({
      where: { coordinadorUserId: ejecutor.id },
      select: selectCarrera,
      orderBy: { nombre: 'asc' },
    });
  }
  return prisma.carrera.findMany({
    where: esAdminGlobal ? {} : { activa: true },
    select: selectCarrera,
    orderBy: { nombre: 'asc' },
  });
}

export async function detalleCarrera(id: string, ejecutor: EjecutorContext) {
  const carrera = await prisma.carrera.findUnique({ where: { id }, select: selectCarrera });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
  if (
    ejecutor.roles.includes(ROLES.COORDINADOR_CARRERA) &&
    carrera.coordinadorUserId !== ejecutor.id
  ) {
    throw new HttpError(403, 'No tienes acceso a esta carrera');
  }
  return carrera;
}

export async function crearCarrera(input: CarreraCreateInput) {
  const existe = await prisma.carrera.findUnique({ where: { nombre: input.nombre } });
  if (existe) {
    throw new HttpError(409, 'Ya existe una carrera con ese nombre');
  }
  return prisma.carrera.create({
    data: { nombre: input.nombre, facultad: input.facultad },
    select: selectCarrera,
  });
}

export async function editarCarrera(id: string, input: CarreraUpdateInput) {
  const carrera = await prisma.carrera.findUnique({ where: { id } });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
  if (input.nombre && input.nombre !== carrera.nombre) {
    const existe = await prisma.carrera.findUnique({ where: { nombre: input.nombre } });
    if (existe) {
      throw new HttpError(409, 'Ya existe una carrera con ese nombre');
    }
  }
  return prisma.carrera.update({
    where: { id },
    data: { nombre: input.nombre, facultad: input.facultad },
    select: selectCarrera,
  });
}

export async function desactivarCarrera(id: string) {
  const carrera = await prisma.carrera.findUnique({ where: { id } });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
  return prisma.carrera.update({ where: { id }, data: { activa: false }, select: selectCarrera });
}

export async function reactivarCarrera(id: string) {
  const carrera = await prisma.carrera.findUnique({ where: { id } });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
  return prisma.carrera.update({ where: { id }, data: { activa: true }, select: selectCarrera });
}

/** Asigna coordinador de carrera. Solo se permite uno por carrera: si ya existe otro, se rechaza. */
export async function asignarCoordinador(carreraId: string, userId: string) {
  const carrera = await prisma.carrera.findUnique({ where: { id: carreraId } });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }

  const usuario = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: { include: { role: true } } },
  });
  if (!usuario || !usuario.activo) {
    throw new HttpError(404, 'Usuario no encontrado');
  }
  const esCoordinadorCarrera = usuario.roles.some(
    (ur) => ur.role.nombre === ROLES.COORDINADOR_CARRERA,
  );
  if (!esCoordinadorCarrera) {
    throw new HttpError(400, 'El usuario debe tener el rol coordinador_carrera');
  }

  if (carrera.coordinadorUserId && carrera.coordinadorUserId !== userId) {
    throw new HttpError(
      409,
      'La carrera ya tiene un coordinador asignado. Remuévelo antes de asignar otro.',
    );
  }

  return prisma.carrera.update({
    where: { id: carreraId },
    data: { coordinadorUserId: userId },
    select: selectCarrera,
  });
}

export async function removerCoordinador(carreraId: string) {
  const carrera = await prisma.carrera.findUnique({ where: { id: carreraId } });
  if (!carrera) {
    throw new HttpError(404, 'Carrera no encontrada');
  }
  return prisma.carrera.update({
    where: { id: carreraId },
    data: { coordinadorUserId: null },
    select: selectCarrera,
  });
}
