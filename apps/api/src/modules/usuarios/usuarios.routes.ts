import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as usuariosController from './usuarios.controller';

export const usuariosRouter = Router();

usuariosRouter.get(
  '/',
  authenticate,
  requirePermission(PERMISOS.usuarios.ver),
  usuariosController.listar,
);
usuariosRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.usuarios.crear),
  usuariosController.crear,
);
usuariosRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.usuarios.editar),
  usuariosController.editar,
);
usuariosRouter.post(
  '/:id/restablecer-password',
  authenticate,
  requirePermission(PERMISOS.usuarios.restablecerPassword),
  usuariosController.restablecerPassword,
);
