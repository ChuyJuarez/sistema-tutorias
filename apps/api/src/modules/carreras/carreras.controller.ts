import type { RequestHandler } from 'express';

import {
  AsignarCoordinadorSchema,
  CarreraCreateSchema,
  CarreraUpdateSchema,
} from '@sistema-tutorias/shared';

import * as carrerasService from './carreras.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const list: RequestHandler = async (req, res, next) => {
  try {
    res.json(await carrerasService.listarCarreras(ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const detalle: RequestHandler = async (req, res, next) => {
  try {
    res.json(await carrerasService.detalleCarrera(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = CarreraCreateSchema.parse(req.body);
    res.status(201).json(await carrerasService.crearCarrera(input));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = CarreraUpdateSchema.parse(req.body);
    res.json(await carrerasService.editarCarrera(req.params.id!, input));
  } catch (err) {
    next(err);
  }
};

export const desactivar: RequestHandler = async (req, res, next) => {
  try {
    res.json(await carrerasService.desactivarCarrera(req.params.id!));
  } catch (err) {
    next(err);
  }
};

export const reactivar: RequestHandler = async (req, res, next) => {
  try {
    res.json(await carrerasService.reactivarCarrera(req.params.id!));
  } catch (err) {
    next(err);
  }
};

export const asignarCoordinador: RequestHandler = async (req, res, next) => {
  try {
    const { userId } = AsignarCoordinadorSchema.parse(req.body);
    res.json(await carrerasService.asignarCoordinador(req.params.id!, userId));
  } catch (err) {
    next(err);
  }
};

export const removerCoordinador: RequestHandler = async (req, res, next) => {
  try {
    res.json(await carrerasService.removerCoordinador(req.params.id!));
  } catch (err) {
    next(err);
  }
};
