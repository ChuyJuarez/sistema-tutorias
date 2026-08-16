import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as sesionesController from './sesiones.controller';

export const sesionesRouter = Router();

sesionesRouter.get(
  '/resumen-por-tutor',
  authenticate,
  requirePermission(PERMISOS.tutoria.ver),
  sesionesController.resumenPorTutor,
);
sesionesRouter.get(
  '/',
  authenticate,
  requirePermission(PERMISOS.tutoria.ver),
  sesionesController.listar,
);
sesionesRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.tutoria.registrar),
  sesionesController.crear,
);
sesionesRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.tutoria.registrar),
  sesionesController.editar,
);
sesionesRouter.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.tutoria.registrar),
  sesionesController.eliminar,
);
