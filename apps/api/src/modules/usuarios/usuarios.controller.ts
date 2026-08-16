import type { RequestHandler } from 'express';

import {
  ListaUsuariosQuerySchema,
  UsuarioCreateSchema,
  UsuarioUpdateSchema,
} from '@sistema-tutorias/shared';

import * as usuariosService from './usuarios.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const listar: RequestHandler = async (req, res, next) => {
  try {
    const query = ListaUsuariosQuerySchema.parse(req.query);
    res.json(await usuariosService.listarUsuarios(query, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const crear: RequestHandler = async (req, res, next) => {
  try {
    const input = UsuarioCreateSchema.parse(req.body);
    res.status(201).json(await usuariosService.crearUsuario(input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const editar: RequestHandler = async (req, res, next) => {
  try {
    const input = UsuarioUpdateSchema.parse(req.body);
    res.json(await usuariosService.editarUsuario(req.params.id!, input, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};

export const restablecerPassword: RequestHandler = async (req, res, next) => {
  try {
    res.json(await usuariosService.restablecerPassword(req.params.id!, ejecutor(req)));
  } catch (err) {
    next(err);
  }
};
