import type { RequestHandler } from 'express';

import {
  CalificacionUpdateSchema,
  CalificacionUpsertSchema,
  FiltrosExportacionCalificacionesSchema,
  ListaCalificacionesQuerySchema,
} from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';

import * as calificacionesService from './calificaciones.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

function xlsxHeaders(res: { setHeader: (k: string, v: string) => void }, filename: string) {
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
}

export const historial: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaCalificacionesQuerySchema.parse(req.query);
    res.json(
      await calificacionesService.historialCalificaciones(
        req.params.alumnoId!,
        query,
        ejecutor(req),
      ),
    );
  } catch (err) {
    next(err);
  }
};

export const upsert: RequestHandler = async (req, res, next) => {
  try {
    const input = CalificacionUpsertSchema.parse(req.body);
    res
      .status(201)
      .json(
        await calificacionesService.upsertCalificacion(req.params.alumnoId!, input, ejecutor(req)),
      );
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = CalificacionUpdateSchema.parse(req.body);
    res.json(
      await calificacionesService.editarCalificacion(
        req.params.alumnoId!,
        req.params.calificacionId!,
        input,
        ejecutor(req),
      ),
    );
  } catch (err) {
    next(err);
  }
};

export const reporte: RequestHandler = async (req, res, next) => {
  try {
    res.json(
      await calificacionesService.reporteCalificaciones(req.params.alumnoId!, ejecutor(req)),
    );
  } catch (err) {
    next(err);
  }
};

export const plantillaImportacion: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await calificacionesService.plantillaImportacionCalificaciones(ejecutor(req));
    xlsxHeaders(res, 'plantilla-importacion-calificaciones.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

export const importar: RequestHandler = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      throw new HttpError(400, 'No se recibió el archivo');
    }
    const resultado = await calificacionesService.importarCalificaciones(
      file.buffer,
      file.originalname,
      ejecutor(req),
    );
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
};

export const exportar: RequestHandler = async (req, res, next) => {
  try {
    const filtros = FiltrosExportacionCalificacionesSchema.parse(req.query);
    const buffer = await calificacionesService.exportarCalificaciones(filtros, ejecutor(req));
    xlsxHeaders(res, 'calificaciones.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
