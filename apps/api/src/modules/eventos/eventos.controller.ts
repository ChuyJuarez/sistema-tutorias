import type { RequestHandler } from 'express';

import {
  AsistenciaBatchSchema,
  AsistenciaSchema,
  EventoCreateSchema,
  EventoUpdateSchema,
  ListaEventosQuerySchema,
} from '@sistema-tutorias/shared';

import * as eventosService from './eventos.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaEventosQuerySchema.parse(req.query);
    res.json(await eventosService.listarEventos(query, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const detalle: RequestHandler = async (req, res, next) => {
  try {
    res.json(await eventosService.detalleEvento(req.params.id!));
  } catch (err) {
    next(err);
  }
};

export const alumnosEvento: RequestHandler = async (req, res, next) => {
  try {
    res.json(await eventosService.listarAlumnosEvento(req.params.id!));
  } catch (err) {
    next(err);
  }
};

export const ocurrencias: RequestHandler = async (req, res, next) => {
  try {
    const desde = req.query.desde ? new Date(String(req.query.desde)) : undefined;
    const hasta = req.query.hasta ? new Date(String(req.query.hasta)) : undefined;
    res.json(await eventosService.generarOcurrencias(req.params.id!, desde, hasta));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = EventoCreateSchema.parse(req.body);
    res.status(201).json(await eventosService.crearEvento(input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = EventoUpdateSchema.parse(req.body);
    res.json(await eventosService.editarEvento(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const desactivar: RequestHandler = async (req, res, next) => {
  try {
    res.json(await eventosService.desactivarEvento(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const qr: RequestHandler = async (req, res, next) => {
  try {
    const png = await eventosService.generarQrAlumno(req.params.alumnoId!, ejecutor(req));
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', 'inline; filename="qr.png"');
    res.send(png);
  } catch (err) {
    next(err);
  }
};

export const registrarAsistencia: RequestHandler = async (req, res, next) => {
  try {
    const input = AsistenciaSchema.parse(req.body);
    const resultado = await eventosService.registrarAsistencia(
      req.params.id!,
      input,
      ejecutor(req),
    );
    res.status(resultado.resultado === 'creado' ? 201 : 200).json(resultado);
  } catch (err) {
    next(err);
  }
};

export const registrarAsistenciaBatch: RequestHandler = async (req, res, next) => {
  try {
    const input = AsistenciaBatchSchema.parse(req.body);
    const resultados = await eventosService.registrarAsistenciaBatch(
      req.params.id!,
      input.asistencias,
      ejecutor(req),
    );
    res.status(200).json(resultados);
  } catch (err) {
    next(err);
  }
};

export const horasExtracurriculares: RequestHandler = async (req, res, next) => {
  try {
    res.json(await eventosService.horasExtracurriculares(req.params.alumnoId!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};
