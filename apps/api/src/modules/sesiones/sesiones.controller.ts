import type { RequestHandler } from 'express';

import {
  ListaSesionesQuerySchema,
  SesionCreateSchema,
  SesionUpdateSchema,
} from '@sistema-tutorias/shared';

import * as sesionesService from './sesiones.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaSesionesQuerySchema.parse(req.query);
    res.json(await sesionesService.listarSesiones(query, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = SesionCreateSchema.parse(req.body);
    res.status(201).json(await sesionesService.crearSesion(input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = SesionUpdateSchema.parse(req.body);
    res.json(await sesionesService.editarSesion(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const eliminar: RequestHandler = async (req, res, next) => {
  try {
    await sesionesService.eliminarSesion(req.params.id!, ejecutor(req));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

export const resumenPorTutor: RequestHandler = async (req, res, next) => {
  try {
    const carrera = typeof req.query.carrera === 'string' ? req.query.carrera : undefined;
    res.json(await sesionesService.resumenPorTutor(carrera, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const sinSesion: RequestHandler = async (req, res, next) => {
  try {
    const dias = req.query.dias ? Number(req.query.dias) : 30;
    const carrera = typeof req.query.carrera === 'string' ? req.query.carrera : undefined;
    res.json(await sesionesService.alumnosSinSesion(dias, carrera, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const historialSesiones: RequestHandler = async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 20);
    res.json(
      await sesionesService.historialPorAlumno(req.params.alumnoId!, page, pageSize, ejecutor(req)),
    );
  } catch (err) {
    next(err);
  }
};
