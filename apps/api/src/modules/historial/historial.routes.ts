import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as historialController from './historial.controller';

export const historialRouter = Router();

historialRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.historial.registrar),
  historialController.crear,
);
historialRouter.get('/:id', authenticate, historialController.detalle);
historialRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.historial.registrar),
  historialController.editar,
);
historialRouter.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.historial.registrar),
  historialController.eliminar,
);
