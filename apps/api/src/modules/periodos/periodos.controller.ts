import type { RequestHandler } from 'express';

import { PeriodoCreateSchema, PeriodoUpdateSchema } from '@sistema-tutorias/shared';

import * as periodosService from './periodos.service';

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const estado = typeof req.query.estado === 'string' ? req.query.estado : undefined;
    res.json(await periodosService.listarPeriodos(estado));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = PeriodoCreateSchema.parse(req.body);
    res.status(201).json(await periodosService.crearPeriodo(input));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = PeriodoUpdateSchema.parse(req.body);
    res.json(await periodosService.editarPeriodo(req.params.id!, input));
  } catch (err) {
    next(err);
  }
};

export const activar: RequestHandler = async (req, res, next) => {
  try {
    res.json(await periodosService.activarPeriodo(req.params.id!));
  } catch (err) {
    next(err);
  }
};
