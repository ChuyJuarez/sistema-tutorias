import type { RequestHandler } from 'express';

import {
  AlumnoUpdateSchema,
  AsignarTutorSchema,
  ListaAlumnosQuerySchema,
} from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';

import * as alumnosService from './alumnos.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaAlumnosQuerySchema.parse(req.query);
    res.json(await alumnosService.listarAlumnos(query, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const detalle: RequestHandler = async (req, res, next) => {
  try {
    res.json(await alumnosService.detalleAlumno(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = AlumnoUpdateSchema.parse(req.body);
    res.json(await alumnosService.editarAlumno(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const asignarTutor: RequestHandler = async (req, res, next) => {
  try {
    const { tutorUserId } = AsignarTutorSchema.parse(req.body);
    res.json(await alumnosService.asignarTutor(req.params.id!, tutorUserId, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const plantillaImportacion: RequestHandler = async (_req, res, next) => {
  try {
    const buffer = await alumnosService.plantillaImportacion();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="plantilla-importacion-alumnos.xlsx"',
    );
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
    const resultado = await alumnosService.importarAlumnos(
      file.buffer,
      file.originalname,
      ejecutor(req),
    );
    res.status(201).json(resultado);
  } catch (err) {
    next(err);
  }
};

export const resultadoImportacion: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await alumnosService.obtenerResultadoImportacion(req.params.resultadoId!);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="resultado-importacion.xlsx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

export const exportar: RequestHandler = async (req, res, next) => {
  try {
    const buffer = await alumnosService.exportarAlumnos(
      {
        carrera: req.query.carrera as string | undefined,
        semestre: req.query.semestre ? Number(req.query.semestre) : undefined,
        estado: req.query.estado as string | undefined,
      },
      ejecutor(req),
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="alumnos.xlsx"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};
