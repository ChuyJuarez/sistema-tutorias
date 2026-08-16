import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

import { ROLES } from '@sistema-tutorias/shared';

import { calcularHorasAplicadas } from '../dashboards/dashboards.service';
import { dashboardGlobal } from '../dashboards/dashboards.service';
import { resultados } from '../encuestas/encuestas.service';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

/** Resuelve el alcance de carrera del ejecutor (CC forzado a la suya). */
async function resolverCarrera(
  carreraId: string | undefined,
  ejecutor: EjecutorContext,
): Promise<string | null> {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  if (alcance) {
    if (carreraId && carreraId !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    return alcance;
  }
  return carreraId ?? null;
}

async function crearWorkbook(
  filas: Array<Record<string, string | number>>,
  hoja: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(hoja);
  if (filas.length > 0) {
    sheet.columns = Object.keys(filas[0]!).map((k) => ({ header: k, key: k, width: 24 }));
  }
  sheet.getRow(1).font = { bold: true };
  filas.forEach((f) => sheet.addRow(f));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function asistenciasXlsx(
  filtros: { eventoId?: string; carreraId?: string },
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const carrera = await resolverCarrera(filtros.carreraId, ejecutor);

  const whereEvento: { id?: string; carreraId?: string } = {};
  if (filtros.eventoId) {
    whereEvento.id = filtros.eventoId;
  }
  if (carrera) {
    whereEvento.carreraId = carrera;
  }

  const eventos = await prisma.evento.findMany({
    where: whereEvento,
    select: { id: true, nombre: true },
    orderBy: { fechaInicio: 'desc' },
  });

  // Validación de alcance para un evento concreto (CC solo eventos de su carrera).
  if (filtros.eventoId && esAdminGlobal(ejecutor.roles)) {
    const ev = await prisma.evento.findUnique({ where: { id: filtros.eventoId } });
    if (!ev) {
      throw new HttpError(404, 'Evento no encontrado');
    }
  }

  const asistencias = await prisma.asistenciaEvento.findMany({
    where: { eventoId: { in: eventos.map((e) => e.id) } },
    include: {
      alumno: { select: { matricula: true, user: { select: { nombre: true, apellidos: true } } } },
    },
    orderBy: { fechaHoraLocal: 'desc' },
  });

  const nombres = new Map(eventos.map((e) => [e.id, e.nombre]));
  const filas = asistencias.map((a) => ({
    evento: nombres.get(a.eventoId) ?? '—',
    matricula: a.alumno.matricula,
    alumno: `${a.alumno.user.nombre} ${a.alumno.user.apellidos}`,
    fechaHoraLocal: a.fechaHoraLocal.toISOString(),
    origen: a.origen,
  }));

  return crearWorkbook(filas, 'Asistencias');
}

export async function horasXlsx(
  filtros: { carreraId?: string },
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const carrera = await resolverCarrera(filtros.carreraId, ejecutor);

  const alumnos = await prisma.alumno.findMany({
    where: { estado: 'activo', ...(carrera ? { carreraId: carrera } : {}) },
    select: {
      id: true,
      matricula: true,
      user: { select: { nombre: true, apellidos: true } },
      carrera: { select: { nombre: true } },
    },
    orderBy: { matricula: 'asc' },
  });

  const asistencias = await prisma.asistenciaEvento.findMany({
    where: { alumnoId: { in: alumnos.map((a) => a.id) } },
    include: {
      evento: { select: { tipo: true, horasOtorgadas: true } },
      alumno: { select: { id: true } },
    },
  });

  const { porAlumno } = await calcularHorasAplicadas(
    asistencias.map((a) => ({
      alumnoId: a.alumno.id,
      tipo: a.evento.tipo,
      horasOtorgadas: a.evento.horasOtorgadas,
    })),
  );
  const porTipo = new Map<string, Record<string, number>>();
  for (const a of asistencias) {
    const m = porTipo.get(a.alumno.id) ?? {};
    m[a.evento.tipo] = (m[a.evento.tipo] ?? 0) + a.evento.horasOtorgadas;
    porTipo.set(a.alumno.id, m);
  }

  const filas = alumnos.map((a) => {
    const tipos = porTipo.get(a.id) ?? {};
    return {
      matricula: a.matricula,
      nombre: a.user.nombre,
      apellidos: a.user.apellidos,
      carrera: a.carrera.nombre,
      deportivo: tipos.deportivo ?? 0,
      academico: tipos.academico ?? 0,
      cultural: tipos.cultural ?? 0,
      totalAplicado: porAlumno.get(a.id) ?? 0,
    };
  });

  return crearWorkbook(filas, 'Horas');
}

export async function sesionesXlsx(
  filtros: { carreraId?: string },
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const carrera = await resolverCarrera(filtros.carreraId, ejecutor);

  const sesiones = await prisma.sesionTutoria.findMany({
    where: carrera ? { alumno: { carreraId: carrera } } : {},
    include: {
      alumno: { select: { matricula: true, user: { select: { nombre: true, apellidos: true } } } },
      tutor: { select: { nombre: true, apellidos: true } },
    },
    orderBy: { fecha: 'desc' },
  });

  const filas = sesiones.map((s) => ({
    fecha: s.fecha.toISOString(),
    matricula: s.alumno.matricula,
    alumno: `${s.alumno.user.nombre} ${s.alumno.user.apellidos}`,
    tutor: `${s.tutor.nombre} ${s.tutor.apellidos}`,
    modalidad: s.modalidad,
    motivo: s.motivo,
  }));

  return crearWorkbook(filas, 'Sesiones');
}

export async function encuestasXlsx(
  filtros: { encuestaId?: string },
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  if (!filtros.encuestaId) {
    throw new HttpError(400, 'Indica la encuesta');
  }
  const res = await resultados(filtros.encuestaId, ejecutor);

  const filas: Array<Record<string, string | number>> = [];
  for (const p of res.preguntas) {
    if (p.tipo === 'opcion_multiple') {
      for (const op of p.opciones ?? []) {
        filas.push({
          encuesta: res.encuesta.titulo,
          pregunta: p.titulo,
          valor: op,
          conteo: p.distribucion?.[op] ?? 0,
        });
      }
    } else if (p.tipo === 'escala' || p.tipo === 'numerico') {
      filas.push({
        encuesta: res.encuesta.titulo,
        pregunta: p.titulo,
        valor: 'Promedio',
        conteo: p.promedio ?? 0,
      });
      filas.push({
        encuesta: res.encuesta.titulo,
        pregunta: p.titulo,
        valor: 'Mínimo',
        conteo: p.min ?? 0,
      });
      filas.push({
        encuesta: res.encuesta.titulo,
        pregunta: p.titulo,
        valor: 'Máximo',
        conteo: p.max ?? 0,
      });
    } else {
      filas.push({
        encuesta: res.encuesta.titulo,
        pregunta: p.titulo,
        valor: 'Respuestas de texto',
        conteo: p.respondidas,
      });
    }
  }

  return crearWorkbook(filas, 'Encuestas');
}

export async function reporteCarreraPdf(
  carreraId: string,
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const carrera = await resolverCarrera(carreraId, ejecutor);
  if (!carrera) {
    throw new HttpError(400, 'Indica la carrera para el reporte');
  }

  const [data, carreraRow] = await Promise.all([
    dashboardGlobal(carrera, ejecutor),
    prisma.carrera.findUnique({ where: { id: carrera }, select: { nombre: true, facultad: true } }),
  ]);

  const doc = new PDFDocument({ margin: 48 });
  const chunks: Buffer[] = [];
  doc.on('data', (c) => chunks.push(c as Buffer));
  const terminado = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  doc.fontSize(20).text(`Reporte de la carrera: ${carreraRow?.nombre ?? '—'}`, { align: 'center' });
  doc
    .fontSize(10)
    .text(
      `Facultad: ${carreraRow?.facultad ?? '—'} · Generado: ${new Date().toLocaleString('es-MX')}`,
      { align: 'center' },
    );
  doc.moveDown(1.5);

  doc.fontSize(14).text('Tutoría');
  doc.fontSize(11).text(`- Sesiones de tutoría registradas: ${data.sesionesTotales}`);
  doc.text(`- Alumnos activos: ${data.alumnosActivos}`);
  doc.moveDown();

  doc.fontSize(14).text('Asistencia y horas extracurriculares');
  doc.fontSize(11).text(`- Registros de asistencia: ${data.asistenciasEvento}`);
  doc.text(`- Horas extracurriculares (brutas): ${data.horasExtracurriculares}`);
  doc.text(
    `- Horas extracurriculares (aplicadas con topes): ${data.horasExtracurricularesAplicadas}`,
  );
  doc.moveDown();

  doc.fontSize(14).text('Encuestas socioeconómicas');
  if (data.avanceEncuestas.length === 0) {
    doc.fontSize(11).text('- Sin encuestas para esta carrera.');
  }
  for (const e of data.avanceEncuestas) {
    doc.fontSize(11).text(`- ${e.titulo}: ${e.respondidas}/${e.totalAlumnos} (${e.porcentaje}%)`);
  }
  doc.moveDown();

  doc.fontSize(14).text('Alumnos por carrera');
  for (const a of data.alumnosPorCarrera) {
    doc.fontSize(11).text(`- ${a.carreraNombre}: ${a.total}`);
  }

  doc.end();
  return terminado;
}
