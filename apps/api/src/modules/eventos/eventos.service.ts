import {
  ROLES,
  type AsistenciaResultado,
  type DiaSemana,
  type EventoCreateInput,
  type EventoInfo,
  type EventoUpdateInput,
  type OcurrenciaEvento,
  type TopesHoras,
} from '@sistema-tutorias/shared';

import type { Prisma } from '@prisma/client';
import { Prisma as PrismaValue } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { generarQrPng, parsearQrContenido } from '../../lib/qr';
import { getAlcanceCarrera } from '../../lib/scoping';
import { getTopesHoras } from '../configuracion/configuracion.service';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const TIPOS_HORAS = ['deportivo', 'academico', 'cultural'] as const;
const TOLERANCIA_MS = 60 * 60 * 1000;

/** Índice de día de la semana (getUTCDay): 0=DOM ... 6=SAB. */
const DIAS_INDICE: DiaSemana[] = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];

/** Devuelve el día natural (UTC, sin hora) de una fecha. */
function inicioDeDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function diaSemanaDe(fecha: Date): DiaSemana {
  return DIAS_INDICE[new Date(fecha).getUTCDay()] ?? 'DOM';
}

const selectEvento = {
  id: true,
  nombre: true,
  tipo: true,
  carreraId: true,
  fechaInicio: true,
  fechaFin: true,
  horasOtorgadas: true,
  esRecurrente: true,
  diasSemana: true,
  activo: true,
  creadoPorUserId: true,
  carrera: { select: { id: true, nombre: true } },
  _count: { select: { asistencias: true } },
} satisfies Prisma.EventoSelect;

type EventoRow = Prisma.EventoGetPayload<{ select: typeof selectEvento }>;

function mapear(e: EventoRow): EventoInfo {
  return {
    id: e.id,
    nombre: e.nombre,
    tipo: e.tipo,
    carreraId: e.carreraId,
    carrera: e.carrera,
    fechaInicio: e.fechaInicio.toISOString(),
    fechaFin: e.fechaFin.toISOString(),
    horasOtorgadas: e.horasOtorgadas,
    esRecurrente: e.esRecurrente,
    diasSemana: e.diasSemana as DiaSemana[],
    activo: e.activo,
    creadoPorUserId: e.creadoPorUserId,
    _count: e._count,
  };
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

export interface ListaEventosParams {
  page: number;
  pageSize: number;
  tipo?: string;
  carrera?: string;
  activo?: 'true' | 'false';
}

export async function listarEventos(params: ListaEventosParams, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);

  const where: Prisma.EventoWhereInput = {};
  if (alcance && !esAdminGlobal(ejecutor.roles)) {
    where.OR = [{ carreraId: alcance }, { carreraId: null }];
  }
  if (params.tipo) {
    where.tipo = params.tipo;
  }
  if (params.carrera) {
    where.carreraId = params.carrera;
  }
  if (params.activo === 'true') {
    where.activo = true;
  } else if (params.activo === 'false') {
    where.activo = false;
  }

  const [items, total] = await Promise.all([
    prisma.evento.findMany({
      where,
      select: selectEvento,
      orderBy: { fechaInicio: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
    prisma.evento.count({ where }),
  ]);

  return { items: items.map(mapear), total, page: params.page, pageSize: params.pageSize };
}

export async function detalleEvento(id: string) {
  const evento = await prisma.evento.findUnique({ where: { id }, select: selectEvento });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }
  return mapear(evento);
}

/** Roster de alumnos (con QR) que pueden asistir a un evento, para la app offline. */
export async function listarAlumnosEvento(eventoId: string) {
  const evento = await prisma.evento.findUnique({
    where: { id: eventoId },
    select: { id: true, carreraId: true },
  });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }

  const alumnos = await prisma.alumno.findMany({
    where: {
      estado: 'activo',
      ...(evento.carreraId ? { carreraId: evento.carreraId } : {}),
    },
    select: {
      id: true,
      matricula: true,
      qrUuid: true,
      user: { select: { nombre: true, apellidos: true } },
    },
    orderBy: { matricula: 'asc' },
  });

  return alumnos.map((a) => ({
    alumnoId: a.id,
    matricula: a.matricula,
    qrUuid: a.qrUuid,
    nombre: a.user.nombre,
    apellidos: a.user.apellidos,
  }));
}

export async function crearEvento(input: EventoCreateInput, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  if (alcance && !esAdminGlobal(ejecutor.roles)) {
    if (!input.carreraId) {
      throw new HttpError(
        403,
        'Los Coordinadores de Carrera solo crean eventos de su propia carrera',
      );
    }
    if (input.carreraId !== alcance) {
      throw new HttpError(403, 'No puedes crear eventos para otra carrera');
    }
  }

  const evento = await prisma.evento.create({
    data: {
      nombre: input.nombre,
      tipo: input.tipo,
      carreraId: input.carreraId ?? null,
      fechaInicio: input.fechaInicio,
      fechaFin: input.fechaFin,
      horasOtorgadas: input.horasOtorgadas,
      esRecurrente: input.esRecurrente ?? false,
      diasSemana: input.esRecurrente ? (input.diasSemana ?? []) : [],
      creadoPorUserId: ejecutor.id,
    },
    select: selectEvento,
  });
  return mapear(evento);
}

export async function editarEvento(
  id: string,
  input: EventoUpdateInput,
  ejecutor: EjecutorContext,
) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const evento = await prisma.evento.findUnique({ where: { id } });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }
  if (alcance && !esAdminGlobal(ejecutor.roles)) {
    if (evento.carreraId !== alcance) {
      throw new HttpError(403, 'No puedes editar un evento de otra carrera');
    }
    if (input.carreraId !== undefined && input.carreraId !== alcance) {
      throw new HttpError(403, 'No puedes mover el evento a otra carrera');
    }
  }

  const editado = await prisma.evento.update({
    where: { id },
    data: {
      nombre: input.nombre,
      tipo: input.tipo,
      carreraId: input.carreraId,
      fechaInicio: input.fechaInicio,
      fechaFin: input.fechaFin,
      horasOtorgadas: input.horasOtorgadas,
      esRecurrente: input.esRecurrente,
      diasSemana: input.esRecurrente === false ? [] : input.diasSemana,
      activo: input.activo,
    },
    select: selectEvento,
  });
  return mapear(editado);
}

export async function desactivarEvento(id: string, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const evento = await prisma.evento.findUnique({ where: { id } });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }
  if (alcance && !esAdminGlobal(ejecutor.roles) && evento.carreraId !== alcance) {
    throw new HttpError(403, 'No puedes desactivar un evento de otra carrera');
  }
  const editado = await prisma.evento.update({
    where: { id },
    data: { activo: false },
    select: selectEvento,
  });
  return mapear(editado);
}

/** Genera el PNG del QR de un alumno con autorización contextual. */
export async function generarQrAlumno(
  alumnoParam: string,
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: alumnoParam }, { userId: alumnoParam }] },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }

  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esAdmin = esAdminGlobal(ejecutor.roles);
  const esElAlumno = alumno.userId === ejecutor.id;
  const esCC = alcance === alumno.carreraId;
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;
  if (!esAdmin && !esElAlumno && !esCC && !esTutorAsignado) {
    throw new HttpError(403, 'No tienes acceso al QR de este alumno');
  }

  return generarQrPng(alumno.qrUuid);
}

async function registrarAsistenciaInterna(
  eventoId: string,
  input: { qrUuid: string; syncUuid: string; fechaHoraLocal: Date },
  ejecutor: EjecutorContext,
  origen: 'online' | 'sync_offline',
): Promise<AsistenciaResultado> {
  const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }
  if (!evento.activo) {
    return { resultado: 'error', motivo: 'El evento no está activo' };
  }

  const qrUuid = parsearQrContenido(input.qrUuid);
  const alumno = await prisma.alumno.findUnique({ where: { qrUuid } });
  if (!alumno) {
    return { resultado: 'error', motivo: 'Alumno no encontrado' };
  }

  // Rango de fechas del evento (con la misma tolerancia de Fase 5).
  const desde = new Date(evento.fechaInicio.getTime() - TOLERANCIA_MS);
  const hasta = new Date(evento.fechaFin.getTime() + TOLERANCIA_MS);
  if (input.fechaHoraLocal < desde || input.fechaHoraLocal > hasta) {
    return { resultado: 'error', motivo: 'Fuera del rango de fechas del evento' };
  }

  // Día natural (UTC) calculado por el servidor a partir de fechaHoraLocal.
  const fecha = inicioDeDia(input.fechaHoraLocal);
  const esRecurrente = evento.esRecurrente;

  // Idempotencia de reintentos (Fase 5 intacta): el mismo syncUuid ya procesado
  // devuelve ya_existente sin importar la regla de recurrencia.
  const existentePorSync = await prisma.asistenciaEvento.findFirst({
    where: { eventoId: evento.id, alumnoId: alumno.id, syncUuid: input.syncUuid },
  });
  if (existentePorSync) {
    return { resultado: 'ya_existente', motivo: 'Registro duplicado (syncUuid ya procesado)' };
  }

  if (esRecurrente) {
    // El día de la semana debe estar configurado para el evento recurrente.
    const dia = diaSemanaDe(input.fechaHoraLocal);
    if (!evento.diasSemana.includes(dia)) {
      return {
        resultado: 'dia_no_valido',
        motivo: 'Hoy no corresponde asistencia para este evento',
      };
    }
    // Un solo registro contable por alumno/evento/día natural.
    const existenteHoy = await prisma.asistenciaEvento.findFirst({
      where: { eventoId: evento.id, alumnoId: alumno.id, fecha },
    });
    if (existenteHoy) {
      return {
        resultado: 'ya_registrado_hoy',
        motivo: 'Este alumno ya tiene asistencia registrada hoy para este evento',
      };
    }
  } else {
    // Evento no recurrente: una sola asistencia por alumno (comportamiento Fase 5).
    const existente = await prisma.asistenciaEvento.findFirst({
      where: { eventoId: evento.id, alumnoId: alumno.id },
    });
    if (existente) {
      return { resultado: 'ya_existente', motivo: 'El alumno ya está registrado en este evento' };
    }
  }

  try {
    const asistencia = await prisma.asistenciaEvento.create({
      data: {
        eventoId: evento.id,
        alumnoId: alumno.id,
        fechaHoraLocal: input.fechaHoraLocal,
        fecha,
        registradoPorUserId: ejecutor.id,
        origen,
        syncUuid: input.syncUuid,
      },
    });
    return {
      resultado: 'creado',
      asistencia: {
        id: asistencia.id,
        eventoId: asistencia.eventoId,
        alumnoId: asistencia.alumnoId,
        fechaHoraLocal: asistencia.fechaHoraLocal.toISOString(),
        origen: asistencia.origen,
      },
    };
  } catch (err) {
    if (err instanceof PrismaValue.PrismaClientKnownRequestError && err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? (err.meta.target as string[]) : [];
      // Reintento del mismo syncUuid => idempotencia (Fase 5 intacta).
      if (target.includes('syncUuid')) {
        return { resultado: 'ya_existente', motivo: 'Registro duplicado (syncUuid ya procesado)' };
      }
      // Choque de negocio (eventoId, alumnoId, fecha).
      if (target.includes('fecha')) {
        return esRecurrente
          ? {
              resultado: 'ya_registrado_hoy',
              motivo: 'Este alumno ya tiene asistencia registrada hoy para este evento',
            }
          : { resultado: 'ya_existente', motivo: 'El alumno ya está registrado en este evento' };
      }
      return { resultado: 'ya_existente', motivo: 'Registro duplicado (syncUuid ya procesado)' };
    }
    throw err;
  }
}

/** Calcula al vuelo las fechas válidas de un evento recurrente dentro del rango dado. */
export async function generarOcurrencias(
  eventoId: string,
  desde?: Date,
  hasta?: Date,
): Promise<OcurrenciaEvento[]> {
  const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }
  if (!evento.esRecurrente) {
    return [];
  }

  const inicio = inicioDeDia(desde && desde > evento.fechaInicio ? desde : evento.fechaInicio);
  const fin = inicioDeDia(hasta && hasta < evento.fechaFin ? hasta : evento.fechaFin);
  const dias = new Set(evento.diasSemana);

  const ocurrencias: OcurrenciaEvento[] = [];
  const cursor = new Date(inicio);
  let iteraciones = 0;
  // Límite defensivo: máximo ~1 año de días para evitar bucles con rangos enormes.
  while (cursor <= fin && iteraciones < 366) {
    const dia = diaSemanaDe(cursor);
    if (dias.has(dia)) {
      ocurrencias.push({ fecha: cursor.toISOString().slice(0, 10), diaSemana: dia });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    iteraciones++;
  }
  return ocurrencias;
}

export async function registrarAsistencia(
  eventoId: string,
  input: { qrUuid: string; syncUuid: string; fechaHoraLocal: Date },
  ejecutor: EjecutorContext,
): Promise<AsistenciaResultado> {
  return registrarAsistenciaInterna(eventoId, input, ejecutor, 'online');
}

export async function registrarAsistenciaBatch(
  eventoId: string,
  items: Array<{ qrUuid: string; syncUuid: string; fechaHoraLocal: Date }>,
  ejecutor: EjecutorContext,
) {
  const evento = await prisma.evento.findUnique({ where: { id: eventoId } });
  if (!evento) {
    throw new HttpError(404, 'Evento no encontrado');
  }

  const resultados: Array<{ index: number; resultado: string; motivo?: string }> = [];
  for (let i = 0; i < items.length; i++) {
    try {
      const r = await registrarAsistenciaInterna(eventoId, items[i]!, ejecutor, 'sync_offline');
      resultados.push({ index: i, resultado: r.resultado, motivo: r.motivo });
    } catch (err) {
      resultados.push({
        index: i,
        resultado: 'error',
        motivo: err instanceof Error ? err.message : 'Error',
      });
    }
  }
  return resultados;
}

export async function horasExtracurriculares(alumnoParam: string, ejecutor: EjecutorContext) {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: alumnoParam }, { userId: alumnoParam }] },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }

  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const esElAlumno = alumno.userId === ejecutor.id;
  const esCC = alcance === alumno.carreraId;
  const esTutorAsignado = alumno.tutorUserId === ejecutor.id;

  let esTutorMismaCarrera = false;
  if (ejecutor.roles.includes(ROLES.TUTOR) && !esTutorAsignado) {
    const tutor = await prisma.tutor.findUnique({ where: { userId: ejecutor.id } });
    esTutorMismaCarrera = tutor?.carreraId === alumno.carreraId;
  }

  if (
    !esAdminGlobal(ejecutor.roles) &&
    !esElAlumno &&
    !esCC &&
    !esTutorAsignado &&
    !esTutorMismaCarrera
  ) {
    throw new HttpError(403, 'No tienes acceso a las horas de este alumno');
  }

  const asistencias = await prisma.asistenciaEvento.findMany({
    where: { alumnoId: alumno.id },
    include: { evento: { select: { tipo: true, horasOtorgadas: true } } },
  });

  const suma: Record<string, number> = {};
  for (const a of asistencias) {
    suma[a.evento.tipo] = (suma[a.evento.tipo] ?? 0) + a.evento.horasOtorgadas;
  }

  const topes = await getTopesHoras();
  const porTipo = TIPOS_HORAS.map((tipo) => {
    const horas = suma[tipo] ?? 0;
    const tope = topes[tipo];
    const horasAplicadas = tope !== null ? Math.min(horas, tope) : horas;
    return { tipo, horas, tope, horasAplicadas };
  });

  const total = porTipo.reduce((acc, p) => acc + p.horasAplicadas, 0);
  return { porTipo, total };
}

export type { TopesHoras };
