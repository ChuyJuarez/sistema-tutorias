import {
  ROLES,
  type DashboardAlumno,
  type DashboardGlobal,
  type DashboardTutor,
} from '@sistema-tutorias/shared';

import { getTopesHoras } from '../configuracion/configuracion.service';
import { horasExtracurriculares } from '../eventos/eventos.service';
import { encuestasActivas } from '../encuestas/encuestas.service';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';
import { historialPorAlumno } from '../sesiones/sesiones.service';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const TIPOS_HORAS = ['deportivo', 'academico', 'cultural'] as const;

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

/** Calcula horas aplicadas (con topes) agrupadas por alumno a partir de asistencias. */
export async function calcularHorasAplicadas(
  asistencias: Array<{ alumnoId: string; tipo: string; horasOtorgadas: number }>,
): Promise<{ porAlumno: Map<string, number>; total: number }> {
  const porAlumnoTipo = new Map<string, Record<string, number>>();
  for (const a of asistencias) {
    const m = porAlumnoTipo.get(a.alumnoId) ?? {};
    m[a.tipo] = (m[a.tipo] ?? 0) + a.horasOtorgadas;
    porAlumnoTipo.set(a.alumnoId, m);
  }
  const topes = await getTopesHoras();
  const porAlumno = new Map<string, number>();
  let total = 0;
  for (const [alumnoId, tipos] of porAlumnoTipo) {
    let suma = 0;
    for (const tipo of TIPOS_HORAS) {
      const h = tipos[tipo] ?? 0;
      const tope = topes[tipo];
      suma += tope !== null ? Math.min(h, tope) : h;
    }
    porAlumno.set(alumnoId, suma);
    total += suma;
  }
  return { porAlumno, total };
}

export async function dashboardGlobal(
  carreraId: string | undefined,
  ejecutor: EjecutorContext,
): Promise<DashboardGlobal> {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  if (!esAdminGlobal(ejecutor.roles) && !alcance) {
    throw new HttpError(403, 'No tienes acceso a este dashboard');
  }

  let carreraFilter = carreraId;
  if (alcance) {
    if (carreraId && carreraId !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }
  const donde = carreraFilter ? { carreraId: carreraFilter } : {};

  const alumnosActivos = await prisma.alumno.count({ where: { estado: 'activo', ...donde } });

  const alumnosAgrupados = await prisma.alumno.groupBy({
    by: ['carreraId'],
    _count: { _all: true },
    where: { estado: 'activo', ...donde },
  });
  const carreras = await prisma.carrera.findMany({ select: { id: true, nombre: true } });
  const nombres = new Map(carreras.map((c) => [c.id, c.nombre]));
  const alumnosPorCarrera = alumnosAgrupados.map((a) => ({
    carreraId: a.carreraId,
    carreraNombre: nombres.get(a.carreraId) ?? 'Desconocida',
    total: a._count._all,
  }));

  const sesionesTotales = await prisma.sesionTutoria.count({
    where: carreraFilter ? { alumno: { carreraId: carreraFilter } } : {},
  });

  const asistencias = await prisma.asistenciaEvento.findMany({
    where: carreraFilter ? { alumno: { carreraId: carreraFilter } } : {},
    include: {
      evento: { select: { tipo: true, horasOtorgadas: true } },
      alumno: { select: { id: true } },
    },
  });
  const horasExtracurricularesRaw = asistencias.reduce(
    (acc, a) => acc + a.evento.horasOtorgadas,
    0,
  );
  const { total: horasExtracurricularesAplicadas } = await calcularHorasAplicadas(
    asistencias.map((a) => ({
      alumnoId: a.alumno.id,
      tipo: a.evento.tipo,
      horasOtorgadas: a.evento.horasOtorgadas,
    })),
  );

  const encuestas = await prisma.encuesta.findMany({
    where: alcance ? { alcance: 'carrera', carreraId: alcance } : {},
    include: { _count: { select: { respuestas: true } } },
    orderBy: { fechaInicio: 'desc' },
  });
  const avanceEncuestas = encuestas.map((e) => ({
    encuestaId: e.id,
    titulo: e.titulo,
    respondidas: e._count.respuestas,
    totalAlumnos: alumnosActivos,
    porcentaje: alumnosActivos > 0 ? Math.round((e._count.respuestas / alumnosActivos) * 100) : 0,
  }));

  return {
    alumnosActivos,
    alumnosPorCarrera,
    sesionesTotales,
    asistenciasEvento: asistencias.length,
    horasExtracurriculares: horasExtracurricularesRaw,
    horasExtracurricularesAplicadas,
    avanceEncuestas,
  };
}

export async function dashboardTutor(ejecutor: EjecutorContext): Promise<DashboardTutor> {
  const tutor = await prisma.tutor.findUnique({ where: { userId: ejecutor.id } });
  if (!tutor) {
    throw new HttpError(403, 'Tu cuenta no tiene un perfil de tutor');
  }

  const alumnos = await prisma.alumno.findMany({
    where: { tutorUserId: ejecutor.id, estado: 'activo' },
    select: {
      id: true,
      matricula: true,
      semestre: true,
      user: { select: { nombre: true, apellidos: true } },
    },
    orderBy: { matricula: 'asc' },
  });
  const alumnoIds = alumnos.map((a) => a.id);

  const sesiones = await prisma.sesionTutoria.findMany({
    where: { tutorId: ejecutor.id, alumnoId: { in: alumnoIds } },
    select: { alumnoId: true, fecha: true },
    orderBy: { fecha: 'desc' },
  });
  const ultimaPorAlumno = new Map<string, Date>();
  for (const s of sesiones) {
    if (!ultimaPorAlumno.has(s.alumnoId)) {
      ultimaPorAlumno.set(s.alumnoId, s.fecha);
    }
  }

  const asistencias = await prisma.asistenciaEvento.findMany({
    where: { alumnoId: { in: alumnoIds } },
    include: {
      evento: { select: { tipo: true, horasOtorgadas: true } },
      alumno: { select: { id: true } },
    },
  });
  const { porAlumno, total: horasTotales } = await calcularHorasAplicadas(
    asistencias.map((a) => ({
      alumnoId: a.alumno.id,
      tipo: a.evento.tipo,
      horasOtorgadas: a.evento.horasOtorgadas,
    })),
  );

  const ahora = Date.now();
  const UMBRAL_DIAS = 30;
  const alumnosResumen = alumnos.map((a) => {
    const ultima = ultimaPorAlumno.get(a.id);
    const dias = ultima ? Math.floor((ahora - ultima.getTime()) / 86400000) : null;
    return {
      alumnoId: a.id,
      matricula: a.matricula,
      nombre: a.user.nombre,
      apellidos: a.user.apellidos,
      semestre: a.semestre,
      ultimaSesion: ultima ? ultima.toISOString() : null,
      horasExtracurriculares: porAlumno.get(a.id) ?? 0,
      alerta: !ultima || dias! > UMBRAL_DIAS,
    };
  });

  const sesionesTotales = await prisma.sesionTutoria.count({ where: { tutorId: ejecutor.id } });

  return {
    tutorId: ejecutor.id,
    alumnosCount: alumnos.length,
    sesionesTotales,
    horasTotales,
    alumnos: alumnosResumen,
  };
}

export async function dashboardAlumno(ejecutor: EjecutorContext): Promise<DashboardAlumno> {
  const alumno = await prisma.alumno.findUnique({ where: { userId: ejecutor.id } });
  if (!alumno) {
    throw new HttpError(403, 'Tu cuenta no tiene un perfil de alumno');
  }

  const [horas, historial, pendientes] = await Promise.all([
    horasExtracurriculares(alumno.id, ejecutor),
    historialPorAlumno(alumno.id, 1, 5, ejecutor),
    encuestasActivas(ejecutor),
  ]);

  return {
    alumnoId: alumno.id,
    horas,
    ultimasSesiones: historial.items,
    encuestasPendientes: pendientes.length,
  };
}
