import {
  ROLES,
  type HistorialAccesoLogInfo,
  type HistorialAlumnoInfo,
  type HistorialCreateInput,
  type HistorialUpdateInput,
} from '@sistema-tutorias/shared';

import type { Prisma } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { desencriptarTexto, encryptarTexto } from '../../lib/crypto';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

export const selectHistorial = {
  id: true,
  alumnoId: true,
  tipo: true,
  fecha: true,
  descripcion: true,
  descripcionEncriptada: true,
  registradoPorUserId: true,
  nivelConfidencialidad: true,
  createdAt: true,
  registradoPor: { select: { id: true, email: true, nombre: true, apellidos: true } },
} satisfies Prisma.HistorialAlumnoSelect;

type HistorialRow = Prisma.HistorialAlumnoGetPayload<{ select: typeof selectHistorial }>;

function descifrarDescripcion(h: HistorialRow): string {
  if (!h.descripcionEncriptada) {
    return h.descripcion;
  }
  try {
    return desencriptarTexto(h.descripcion);
  } catch {
    // Clave rotada sin re-cifrar: no se puede leer; se marca para evitar romper el listado.
    return '(descifrado no disponible)';
  }
}

function mapear(h: HistorialRow): HistorialAlumnoInfo {
  return {
    id: h.id,
    alumnoId: h.alumnoId,
    tipo: h.tipo,
    fecha: h.fecha.toISOString(),
    descripcion: descifrarDescripcion(h),
    registradoPorUserId: h.registradoPorUserId,
    nivelConfidencialidad: h.nivelConfidencialidad,
    createdAt: h.createdAt.toISOString(),
    registradoPor: h.registradoPor,
  };
}

/** Un registro es sensible si es psicológico o tiene confidencialidad "alta". */
export function esSensible(tipo: string, nivel: string): boolean {
  return tipo === 'psicologico' || nivel === 'alto';
}

interface AlumnoBase {
  id: string;
  userId: string;
  carreraId: string;
  tutorUserId: string | null;
}

interface ContextoAcceso {
  esAdminGlobal: boolean;
  esCC: boolean;
  esTutorAsignado: boolean;
  esTutorMismaCarrera: boolean;
  esElAlumno: boolean;
}

async function contextoAcceso(
  alumno: AlumnoBase,
  ejecutor: EjecutorContext,
): Promise<ContextoAcceso> {
  const roles = new Set(ejecutor.roles);
  const esAdminGlobal = roles.has(ROLES.ADMIN) || roles.has(ROLES.COORDINADOR_GENERAL);
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esCC = alcance === alumno.carreraId;
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;
  const esElAlumno = alumno.userId === ejecutor.id;

  let esTutorMismaCarrera = false;
  if (roles.has(ROLES.TUTOR) && !esTutorAsignado) {
    const tutor = await prisma.tutor.findUnique({ where: { userId: ejecutor.id } });
    esTutorMismaCarrera = tutor?.carreraId === alumno.carreraId;
  }

  return { esAdminGlobal, esCC, esTutorAsignado, esTutorMismaCarrera, esElAlumno };
}

function puedeLeer(c: ContextoAcceso, sensible: boolean): boolean {
  if (c.esAdminGlobal || c.esCC || c.esTutorAsignado) {
    return true;
  }
  if (!sensible && (c.esTutorMismaCarrera || c.esElAlumno)) {
    return true;
  }
  return false;
}

function puedeEscribir(c: ContextoAcceso, sensible: boolean): boolean {
  if (c.esAdminGlobal || c.esCC || c.esTutorAsignado) {
    return true;
  }
  if (!sensible && c.esTutorMismaCarrera) {
    return true;
  }
  return false;
}

async function buscarAlumno(param: string): Promise<AlumnoBase> {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: param }, { userId: param }] },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }
  return alumno;
}

async function logAcceso(
  historialId: string,
  userId: string,
  accion: 'ver' | 'crear' | 'editar',
): Promise<void> {
  await prisma.historialAccesoLog.create({ data: { historialId, userId, accion } });
}

export async function listarHistorialAlumno(
  alumnoParam: string,
  query: { page: number; pageSize: number; tipo?: string },
  ejecutor: EjecutorContext,
) {
  const alumno = await buscarAlumno(alumnoParam);
  const contexto = await contextoAcceso(alumno, ejecutor);

  const where: Prisma.HistorialAlumnoWhereInput = {
    alumnoId: alumno.id,
    ...(query.tipo ? { tipo: query.tipo } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.historialAlumno.findMany({
      where,
      select: selectHistorial,
      orderBy: { fecha: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.historialAlumno.count({ where }),
  ]);

  // Autorización por registro: si no se puede leer uno sensible, se deniega la petición.
  for (const r of items) {
    if (!puedeLeer(contexto, esSensible(r.tipo, r.nivelConfidencialidad))) {
      throw new HttpError(403, 'No tienes acceso a este historial');
    }
  }

  // Cada lectura de un registro sensible queda registrada en auditoría (no se deduplica).
  for (const r of items) {
    if (esSensible(r.tipo, r.nivelConfidencialidad)) {
      await logAcceso(r.id, ejecutor.id, 'ver');
    }
  }

  return { items: items.map(mapear), total, page: query.page, pageSize: query.pageSize };
}

export async function detalleHistorial(id: string, ejecutor: EjecutorContext) {
  const registro = await prisma.historialAlumno.findUnique({
    where: { id },
    select: selectHistorial,
  });
  if (!registro) {
    throw new HttpError(404, 'Registro de historial no encontrado');
  }
  const alumno = await buscarAlumno(registro.alumnoId);
  const contexto = await contextoAcceso(alumno, ejecutor);

  if (!puedeLeer(contexto, esSensible(registro.tipo, registro.nivelConfidencialidad))) {
    throw new HttpError(403, 'No tienes acceso a este historial');
  }
  if (esSensible(registro.tipo, registro.nivelConfidencialidad)) {
    await logAcceso(registro.id, ejecutor.id, 'ver');
  }
  return mapear(registro);
}

export async function crearHistorial(input: HistorialCreateInput, ejecutor: EjecutorContext) {
  const alumno = await buscarAlumno(input.alumnoId);
  const contexto = await contextoAcceso(alumno, ejecutor);
  const sensible = esSensible(input.tipo, input.nivelConfidencialidad);

  if (!puedeEscribir(contexto, sensible)) {
    throw new HttpError(403, 'No tienes permiso para registrar este tipo de historial');
  }

  const creado = await prisma.historialAlumno.create({
    data: {
      alumnoId: alumno.id,
      tipo: input.tipo,
      fecha: input.fecha ?? new Date(),
      descripcion: sensible ? encryptarTexto(input.descripcion) : input.descripcion,
      descripcionEncriptada: sensible,
      registradoPorUserId: ejecutor.id,
      nivelConfidencialidad: input.nivelConfidencialidad,
    },
    select: selectHistorial,
  });

  if (sensible) {
    await logAcceso(creado.id, ejecutor.id, 'crear');
  }
  return mapear(creado);
}

export async function editarHistorial(
  id: string,
  input: HistorialUpdateInput,
  ejecutor: EjecutorContext,
) {
  const registro = await prisma.historialAlumno.findUnique({
    where: { id },
    select: selectHistorial,
  });
  if (!registro) {
    throw new HttpError(404, 'Registro de historial no encontrado');
  }
  const alumno = await buscarAlumno(registro.alumnoId);
  const contexto = await contextoAcceso(alumno, ejecutor);

  if (!puedeEscribir(contexto, esSensible(registro.tipo, registro.nivelConfidencialidad))) {
    throw new HttpError(403, 'No tienes permiso para editar este historial');
  }

  const nuevoTipo = input.tipo ?? registro.tipo;
  const nuevoNivel = input.nivelConfidencialidad ?? registro.nivelConfidencialidad;
  if (esSensible(nuevoTipo, nuevoNivel) && !puedeEscribir(contexto, true)) {
    throw new HttpError(403, 'No tienes permiso para marcar este historial como confidencial');
  }
  const sensibleFinal = esSensible(nuevoTipo, nuevoNivel);
  const nuevaDescripcion = input.descripcion;
  const editado = await prisma.historialAlumno.update({
    where: { id },
    data: {
      tipo: input.tipo,
      fecha: input.fecha,
      descripcion:
        nuevaDescripcion !== undefined
          ? sensibleFinal
            ? encryptarTexto(nuevaDescripcion)
            : nuevaDescripcion
          : undefined,
      descripcionEncriptada: nuevaDescripcion !== undefined ? sensibleFinal : undefined,
      nivelConfidencialidad: input.nivelConfidencialidad,
    },
    select: selectHistorial,
  });

  if (esSensible(editado.tipo, editado.nivelConfidencialidad)) {
    await logAcceso(editado.id, ejecutor.id, 'editar');
  }
  return mapear(editado);
}

export async function eliminarHistorial(id: string, ejecutor: EjecutorContext) {
  const registro = await prisma.historialAlumno.findUnique({
    where: { id },
    select: selectHistorial,
  });
  if (!registro) {
    throw new HttpError(404, 'Registro de historial no encontrado');
  }
  const alumno = await buscarAlumno(registro.alumnoId);
  const contexto = await contextoAcceso(alumno, ejecutor);
  if (!puedeEscribir(contexto, esSensible(registro.tipo, registro.nivelConfidencialidad))) {
    throw new HttpError(403, 'No tienes permiso para eliminar este historial');
  }
  await prisma.historialAlumno.delete({ where: { id } });
}

export async function auditoriaHistorial(alumnoParam: string) {
  const alumno = await buscarAlumno(alumnoParam);

  const logs = await prisma.historialAccesoLog.findMany({
    where: { historial: { alumnoId: alumno.id } },
    include: {
      user: { select: { id: true, email: true, nombre: true, apellidos: true } },
      historial: {
        select: {
          id: true,
          tipo: true,
          fecha: true,
          descripcion: true,
          nivelConfidencialidad: true,
        },
      },
    },
    orderBy: { fecha: 'desc' },
  });

  return logs.map((l): HistorialAccesoLogInfo => ({
    id: l.id,
    historialId: l.historialId,
    userId: l.userId,
    fecha: l.fecha.toISOString(),
    accion: l.accion,
    user: l.user,
    historial: l.historial ? { ...l.historial, fecha: l.historial.fecha.toISOString() } : null,
  }));
}
