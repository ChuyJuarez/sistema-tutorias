import type { RequestHandler } from 'express';

import {
  ListaMateriasQuerySchema,
  MateriaCreateSchema,
  MateriaUpdateSchema,
} from '@sistema-tutorias/shared';

import * as materiasService from './materias.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaMateriasQuerySchema.parse(req.query);
    res.json(await materiasService.listarMaterias(req.params.carreraId!, query));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = MateriaCreateSchema.parse(req.body);
    res
      .status(201)
      .json(await materiasService.crearMateria(req.params.carreraId!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = MateriaUpdateSchema.parse(req.body);
    res.json(
      await materiasService.editarMateria(
        req.params.carreraId!,
        req.params.materiaId!,
        input,
        ejecutor(req),
      ),
    );
  } catch (err) {
    next(err);
  }
};

export const eliminar: RequestHandler = async (req, res, next) => {
  try {
    await materiasService.eliminarMateria(
      req.params.carreraId!,
      req.params.materiaId!,
      ejecutor(req),
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};
