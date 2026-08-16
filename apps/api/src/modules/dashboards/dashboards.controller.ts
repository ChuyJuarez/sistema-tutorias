import type { RequestHandler } from 'express';

import * as dashboardsService from './dashboards.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const global: RequestHandler = async (req, res, next) => {
  try {
    const carreraId = typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined;
    res.json(await dashboardsService.dashboardGlobal(carreraId, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const tutor: RequestHandler = async (req, res, next) => {
  try {
    res.json(await dashboardsService.dashboardTutor(ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const alumno: RequestHandler = async (req, res, next) => {
  try {
    res.json(await dashboardsService.dashboardAlumno(ejecutor(req)));
  } catch (err) {
    next(err);
  }
};
