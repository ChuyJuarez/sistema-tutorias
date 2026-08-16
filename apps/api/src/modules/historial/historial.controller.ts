import type { RequestHandler } from 'express';

import {
  HistorialCreateSchema,
  HistorialUpdateSchema,
  ListaHistorialQuerySchema,
} from '@sistema-tutorias/shared';

import * as historialService from './historial.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listarPorAlumno: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaHistorialQuerySchema.parse(req.query);
    res.json(
      await historialService.listarHistorialAlumno(req.params.alumnoId!, query, ejecutor(req)),
    );
  } catch (err) {
    next(err);
  }
};

export const auditoria: RequestHandler = async (req, res, next) => {
  try {
    res.json(await historialService.auditoriaHistorial(req.params.alumnoId!));
  } catch (err) {
    next(err);
  }
};

export const detalle: RequestHandler = async (req, res, next) => {
  try {
    res.json(await historialService.detalleHistorial(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = HistorialCreateSchema.parse(req.body);
    res.status(201).json(await historialService.crearHistorial(input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = HistorialUpdateSchema.parse(req.body);
    res.json(await historialService.editarHistorial(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const eliminar: RequestHandler = async (req, res, next) => {
  try {
    await historialService.eliminarHistorial(req.params.id!, ejecutor(req));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};
