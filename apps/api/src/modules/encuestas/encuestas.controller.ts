import type { RequestHandler } from 'express';

import {
  EncuestaCreateSchema,
  EncuestaUpdateSchema,
  RespuestaEncuestaSchema,
} from '@sistema-tutorias/shared';

import * as encuestasService from './encuestas.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (_req, res, next) => {
  try {
    res.json(await encuestasService.listarEncuestas());
  } catch (err) {
    next(err);
  }
};

export const visibles: RequestHandler = async (req, res, next) => {
  try {
    res.json(await encuestasService.listarEncuestasVisibles(ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const activas: RequestHandler = async (req, res, next) => {
  try {
    res.json(await encuestasService.encuestasActivas(ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = EncuestaCreateSchema.parse(req.body);
    res.status(201).json(await encuestasService.crearEncuesta(input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = EncuestaUpdateSchema.parse(req.body);
    res.json(await encuestasService.editarEncuesta(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const desactivar: RequestHandler = async (req, res, next) => {
  try {
    res.json(await encuestasService.desactivarEncuesta(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const responder: RequestHandler = async (req, res, next) => {
  try {
    const input = RespuestaEncuestaSchema.parse(req.body);
    res.json(
      await encuestasService.responderEncuesta(
        req.params.id!,
        input.respuestas ?? {},
        ejecutor(req),
      ),
    );
  } catch (err) {
    next(err);
  }
};

export const resultados: RequestHandler = async (req, res, next) => {
  try {
    res.json(await encuestasService.resultados(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const detalleResultados: RequestHandler = async (req, res, next) => {
  try {
    res.json(await encuestasService.detalleResultados(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const indicadores: RequestHandler = async (req, res, next) => {
  try {
    res.json(
      await encuestasService.indicadores(
        {
          carreraId: typeof req.query.carreraId === 'string' ? req.query.carreraId : undefined,
          facultad: typeof req.query.facultad === 'string' ? req.query.facultad : undefined,
        },
        ejecutor(req),
      ),
    );
  } catch (err) {
    next(err);
  }
};
