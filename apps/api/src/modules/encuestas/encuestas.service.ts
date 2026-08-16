import {
  ROLES,
  type EncuestaCreateInput,
  type EncuestaInfo,
  type EncuestaUpdateInput,
  type IndicadorEncuesta,
  type ResultadoPregunta,
  type RespuestaDetalle,
} from '@sistema-tutorias/shared';
import { PreguntaSchema, type Pregunta } from '@sistema-tutorias/shared';

import { Prisma } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const selectEncuesta = {
  id: true,
  titulo: true,
  descripcion: true,
  schemaJson: true,
  alcance: true,
  carreraId: true,
  activa: true,
  fechaInicio: true,
  fechaFin: true,
  creadaPorUserId: true,
  carrera: { select: { id: true, nombre: true } },
  _count: { select: { respuestas: true } },
} satisfies Prisma.EncuestaSelect;

type EncuestaRow = Prisma.EncuestaGetPayload<{ select: typeof selectEncuesta }>;

function mapear(e: EncuestaRow): EncuestaInfo {
  return {
    id: e.id,
    titulo: e.titulo,
    descripcion: e.descripcion,
    schema: parsearSchema(e.schemaJson),
    alcance: e.alcance,
    carreraId: e.carreraId,
    carrera: e.carrera,
    activa: e.activa,
    fechaInicio: e.fechaInicio.toISOString(),
    fechaFin: e.fechaFin.toISOString(),
    creadaPorUserId: e.creadaPorUserId,
    _count: e._count,
  };
}

export function parsearSchema(schemaJson: string): Pregunta[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(schemaJson);
  } catch {
    throw new HttpError(500, 'La encuesta tiene un schema inválido');
  }
  const res = PreguntaSchema.safeParse(parsed);
  if (!res.success) {
    throw new HttpError(500, 'La encuesta tiene un schema inválido');
  }
  return res.data;
}

export interface ErrorValidacion {
  preguntaId: string;
  mensaje: string;
}

export function validarRespuestas(
  schema: Pregunta[],
  respuestas: Record<string, unknown>,
): ErrorValidacion[] {
  const errores: ErrorValidacion[] = [];
  for (const p of schema) {
    const valor = respuestas[p.id];
    const vacio = valor === undefined || valor === null || valor === '';
    if (vacio && p.requerida) {
      errores.push({ preguntaId: p.id, mensaje: `La pregunta "${p.titulo}" es obligatoria` });
      continue;
    }
    if (vacio) {
      continue;
    }
    if (p.tipo === 'opcion_multiple') {
      if (typeof valor !== 'string' || !p.opciones?.includes(valor)) {
        errores.push({ preguntaId: p.id, mensaje: `Valor inválido para "${p.titulo}"` });
      }
    } else if (p.tipo === 'escala') {
      const n = Number(valor);
      if (!Number.isInteger(n) || n < (p.min ?? 0) || n > (p.max ?? 0)) {
        errores.push({ preguntaId: p.id, mensaje: `Debe ser un valor entre ${p.min} y ${p.max}` });
      }
    } else if (p.tipo === 'numerico') {
      const n = Number(valor);
      const fueraMin = p.min !== undefined && p.min !== null && n < p.min;
      const fueraMax = p.max !== undefined && p.max !== null && n > p.max;
      if (!Number.isFinite(n) || fueraMin || fueraMax) {
        errores.push({ preguntaId: p.id, mensaje: 'Debe ser un número válido' });
      }
    } else if (p.tipo === 'texto') {
      if (typeof valor !== 'string') {
        errores.push({ preguntaId: p.id, mensaje: 'Debe ser texto' });
      }
    }
  }
  return errores;
}

export function calcularResultados(
  schema: Pregunta[],
  respuestas: Array<Record<string, unknown>>,
): ResultadoPregunta[] {
  return schema.map((p) => {
    const valores = respuestas.map((r) => r[p.id]);
    const respondidas = valores.filter((v) => v !== undefined && v !== null && v !== '');
    const base = {
      preguntaId: p.id,
      titulo: p.titulo,
      tipo: p.tipo,
      total: respuestas.length,
      respondidas: respondidas.length,
    };

    if (p.tipo === 'opcion_multiple') {
      const distribucion: Record<string, number> = {};
      for (const v of respondidas) {
        const k = String(v);
        distribucion[k] = (distribucion[k] ?? 0) + 1;
      }
      return { ...base, distribucion, opciones: p.opciones };
    }
    if (p.tipo === 'escala' || p.tipo === 'numerico') {
      const numeros = respondidas.map((v) => Number(v)).filter((n) => Number.isFinite(n));
      const distribucion: Record<string, number> = {};
      for (const n of numeros) {
        const k = String(n);
        distribucion[k] = (distribucion[k] ?? 0) + 1;
      }
      return {
        ...base,
        promedio: numeros.length ? numeros.reduce((a, b) => a + b, 0) / numeros.length : null,
        min: numeros.length ? Math.min(...numeros) : null,
        max: numeros.length ? Math.max(...numeros) : null,
        distribucion,
      };
    }
    return base;
  });
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

async function verificarAccesoResultados(
  encuesta: { alcance: string; carreraId: string | null },
  ejecutor: EjecutorContext,
): Promise<void> {
  if (esAdminGlobal(ejecutor.roles)) {
    return;
  }
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  if (!alcance) {
    throw new HttpError(403, 'No tienes acceso a los resultados de encuestas');
  }
  if (encuesta.alcance !== 'carrera' || encuesta.carreraId !== alcance) {
    throw new HttpError(403, 'Solo puedes ver resultados de encuestas de tu carrera');
  }
}

// ---------- Gestión (Admin/Coordinador General) ----------

export async function listarEncuestas() {
  const encuestas = await prisma.encuesta.findMany({
    select: selectEncuesta,
    orderBy: { fechaInicio: 'desc' },
  });
  return encuestas.map(mapear);
}

/** Encuestas cuyos resultados puede consultar el usuario (CC acotado a su carrera). */
export async function listarEncuestasVisibles(ejecutor: EjecutorContext) {
  const alcanceCC = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const where = alcanceCC ? { alcance: 'carrera', carreraId: alcanceCC } : {};
  const encuestas = await prisma.encuesta.findMany({
    where,
    select: selectEncuesta,
    orderBy: { fechaInicio: 'desc' },
  });
  return encuestas.map(mapear);
}

export async function crearEncuesta(input: EncuestaCreateInput, ejecutor: EjecutorContext) {
  if (!esAdminGlobal(ejecutor.roles)) {
    throw new HttpError(403, 'Solo Admin o Coordinador General pueden crear encuestas');
  }
  const creada = await prisma.encuesta.create({
    data: {
      titulo: input.titulo,
      descripcion: input.descripcion,
      schemaJson: JSON.stringify(input.schema),
      alcance: input.alcance,
      carreraId: input.alcance === 'carrera' ? input.carreraId! : null,
      fechaInicio: input.fechaInicio,
      fechaFin: input.fechaFin,
      creadaPorUserId: ejecutor.id,
    },
    select: selectEncuesta,
  });
  return mapear(creada);
}

export async function editarEncuesta(
  id: string,
  input: EncuestaUpdateInput,
  ejecutor: EjecutorContext,
) {
  if (!esAdminGlobal(ejecutor.roles)) {
    throw new HttpError(403, 'Solo Admin o Coordinador General pueden editar encuestas');
  }
  const existente = await prisma.encuesta.findUnique({ where: { id } });
  if (!existente) {
    throw new HttpError(404, 'Encuesta no encontrada');
  }
  const editada = await prisma.encuesta.update({
    where: { id },
    data: {
      titulo: input.titulo,
      descripcion: input.descripcion,
      schemaJson: input.schema ? JSON.stringify(input.schema) : undefined,
      alcance: input.alcance,
      carreraId: input.carreraId,
      fechaInicio: input.fechaInicio,
      fechaFin: input.fechaFin,
      activa: input.activa,
    },
    select: selectEncuesta,
  });
  return mapear(editada);
}

export async function desactivarEncuesta(id: string, ejecutor: EjecutorContext) {
  if (!esAdminGlobal(ejecutor.roles)) {
    throw new HttpError(403, 'Solo Admin o Coordinador General pueden desactivar encuestas');
  }
  const existente = await prisma.encuesta.findUnique({ where: { id } });
  if (!existente) {
    throw new HttpError(404, 'Encuesta no encontrada');
  }
  const editada = await prisma.encuesta.update({
    where: { id },
    data: { activa: false },
    select: selectEncuesta,
  });
  return mapear(editada);
}

// ---------- Alumno ----------

export async function encuestasActivas(ejecutor: EjecutorContext) {
  const alumno = await prisma.alumno.findUnique({ where: { userId: ejecutor.id } });
  if (!alumno) {
    return [];
  }

  const ahora = new Date();
  const encuestas = await prisma.encuesta.findMany({
    where: {
      activa: true,
      fechaInicio: { lte: ahora },
      fechaFin: { gte: ahora },
      OR: [{ alcance: 'facultad' }, { alcance: 'carrera', carreraId: alumno.carreraId }],
    },
    select: selectEncuesta,
    orderBy: { fechaInicio: 'desc' },
  });

  const respondidas = await prisma.respuestaEncuesta.findMany({
    where: { alumnoId: alumno.id },
    select: { encuestaId: true },
  });
  const set = new Set(respondidas.map((r) => r.encuestaId));

  return encuestas.filter((e) => !set.has(e.id)).map(mapear);
}

export async function responderEncuesta(
  encuestaId: string,
  respuestas: Record<string, unknown>,
  ejecutor: EjecutorContext,
) {
  const encuesta = await prisma.encuesta.findUnique({ where: { id: encuestaId } });
  if (!encuesta) {
    throw new HttpError(404, 'Encuesta no encontrada');
  }
  if (!encuesta.activa) {
    throw new HttpError(400, 'La encuesta no está activa');
  }
  const ahora = new Date();
  if (ahora < encuesta.fechaInicio || ahora > encuesta.fechaFin) {
    throw new HttpError(400, 'La encuesta no está dentro de su periodo de respuesta');
  }

  const alumno = await prisma.alumno.findUnique({ where: { userId: ejecutor.id } });
  if (!alumno) {
    throw new HttpError(403, 'Solo los alumnos pueden responder encuestas');
  }
  if (encuesta.alcance === 'carrera' && encuesta.carreraId !== alumno.carreraId) {
    throw new HttpError(403, 'Esta encuesta no aplica para tu carrera');
  }

  const existente = await prisma.respuestaEncuesta.findUnique({
    where: { encuestaId_alumnoId: { encuestaId: encuesta.id, alumnoId: alumno.id } },
  });
  if (existente) {
    throw new HttpError(409, 'Ya respondiste esta encuesta');
  }

  const schema = parsearSchema(encuesta.schemaJson);
  const errores = validarRespuestas(schema, respuestas);
  if (errores.length > 0) {
    throw new HttpError(400, 'La respuesta no es válida', errores);
  }

  try {
    await prisma.respuestaEncuesta.create({
      data: {
        encuestaId: encuesta.id,
        alumnoId: alumno.id,
        respuestasJson: JSON.stringify(respuestas),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(409, 'Ya respondiste esta encuesta');
    }
    throw err;
  }

  return { message: 'Encuesta registrada.' };
}

// ---------- Resultados ----------

export async function resultados(encuestaId: string, ejecutor: EjecutorContext) {
  const encuesta = await prisma.encuesta.findUnique({
    where: { id: encuestaId },
    include: { _count: { select: { respuestas: true } } },
  });
  if (!encuesta) {
    throw new HttpError(404, 'Encuesta no encontrada');
  }
  await verificarAccesoResultados(encuesta, ejecutor);

  const schema = parsearSchema(encuesta.schemaJson);
  const respuestas = await prisma.respuestaEncuesta.findMany({
    where: { encuestaId: encuesta.id },
    select: { respuestasJson: true },
  });
  const parsed = respuestas.map((r) => JSON.parse(r.respuestasJson) as Record<string, unknown>);

  return {
    encuesta: {
      id: encuesta.id,
      titulo: encuesta.titulo,
      descripcion: encuesta.descripcion,
      alcance: encuesta.alcance,
      totalRespuestas: respuestas.length,
    },
    preguntas: calcularResultados(schema, parsed),
  };
}

export async function detalleResultados(encuestaId: string, ejecutor: EjecutorContext) {
  if (!esAdminGlobal(ejecutor.roles)) {
    throw new HttpError(403, 'Solo Admin o Coordinador General pueden ver el detalle individual');
  }
  const encuesta = await prisma.encuesta.findUnique({ where: { id: encuestaId } });
  if (!encuesta) {
    throw new HttpError(404, 'Encuesta no encontrada');
  }

  const respuestas = await prisma.respuestaEncuesta.findMany({
    where: { encuestaId: encuesta.id },
    include: {
      alumno: {
        select: { id: true, matricula: true, user: { select: { nombre: true, apellidos: true } } },
      },
    },
    orderBy: { fecha: 'desc' },
  });

  const detalle: RespuestaDetalle[] = respuestas.map((r) => ({
    alumnoId: r.alumno.id,
    matricula: r.alumno.matricula,
    nombre: r.alumno.user.nombre,
    apellidos: r.alumno.user.apellidos,
    fecha: r.fecha.toISOString(),
    respuestas: JSON.parse(r.respuestasJson) as Record<string, unknown>,
  }));
  return detalle;
}

export async function indicadores(
  filtros: { carreraId?: string; facultad?: string },
  ejecutor: EjecutorContext,
) {
  const alcanceCC = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const carreraFilter = filtros.carreraId;

  const encuestas = await prisma.encuesta.findMany({
    include: {
      carrera: { select: { id: true, nombre: true, facultad: true } },
      respuestas: { select: { respuestasJson: true } },
    },
    orderBy: { fechaInicio: 'desc' },
  });

  let relevantes: typeof encuestas;
  if (alcanceCC) {
    if (carreraFilter && carreraFilter !== alcanceCC) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    relevantes = encuestas.filter((e) => e.alcance === 'carrera' && e.carreraId === alcanceCC);
  } else {
    relevantes = encuestas.filter((e) => {
      if (e.alcance === 'facultad') {
        return true;
      }
      if (carreraFilter) {
        return e.carreraId === carreraFilter;
      }
      if (filtros.facultad) {
        return e.carrera?.facultad === filtros.facultad;
      }
      return true;
    });
  }

  const resultado: IndicadorEncuesta[] = relevantes.map((e) => {
    const schema = parsearSchema(e.schemaJson);
    const parsed = e.respuestas.map((r) => JSON.parse(r.respuestasJson) as Record<string, unknown>);
    return {
      encuestaId: e.id,
      titulo: e.titulo,
      alcance: e.alcance,
      totalRespuestas: e.respuestas.length,
      preguntas: calcularResultados(schema, parsed),
    };
  });

  return { encuestas: resultado };
}
