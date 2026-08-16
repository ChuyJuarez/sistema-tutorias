import type { RequestHandler } from 'express';

import * as reportesService from './reportes.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

function xlsx(res: Parameters<RequestHandler>[1], buffer: Buffer, nombre: string): void {
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}.xlsx"`);
  res.send(buffer);
}

export const asistencias: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await reportesService.asistenciasXlsx(
      {
        eventoId: typeof req.query.eventoId === 'string' ? req.query.eventoId : undefined,
        carreraId: typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined,
      },
      ejecutor(req),
    );
    xlsx(res, buffer, 'asistencias');
  } catch (err) {
    next(err);
  }
};

export const horas: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await reportesService.horasXlsx(
      { carreraId: typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined },
      ejecutor(req),
    );
    xlsx(res, buffer, 'horas-extracurriculares');
  } catch (err) {
    next(err);
  }
};

export const sesiones: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await reportesService.sesionesXlsx(
      { carreraId: typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined },
      ejecutor(req),
    );
    xlsx(res, buffer, 'sesiones-tutoria');
  } catch (err) {
    next(err);
  }
};

export const encuestas: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await reportesService.encuestasXlsx(
      { encuestaId: typeof req.query.encuestaId === 'string' ? req.query.encuestaId : undefined },
      ejecutor(req),
    );
    xlsx(res, buffer, 'encuestas');
  } catch (err) {
    next(err);
  }
};

export const carreraPdf: RequestHandler = async (req, res, next) => {
  try {
    const carreraId = typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined;
    if (!carreraId) {
      res.status(400).json({ error: 'Indica la carrera' });
      return;
    }
    const buffer = await reportesService.reporteCarreraPdf(carreraId, ejecutor(req));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="reporte-carrera.pdf"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
