import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import { materiasRouter } from '../materias/materias.routes';
import * as carrerasController from './carreras.controller';

export const carrerasRouter = Router();

// CRUD de materias por carrera: /carreras/:carreraId/materias
carrerasRouter.use('/:carreraId/materias', materiasRouter);

carrerasRouter.get('/', authenticate, carrerasController.list);
carrerasRouter.get('/:id', authenticate, carrerasController.detalle);
carrerasRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.carreras.crear),
  carrerasController.crear,
);
carrerasRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.carreras.editar),
  carrerasController.editar,
);
carrerasRouter.post(
  '/:id/desactivar',
  authenticate,
  requirePermission(PERMISOS.carreras.editar),
  carrerasController.desactivar,
);
carrerasRouter.post(
  '/:id/reactivar',
  authenticate,
  requirePermission(PERMISOS.carreras.editar),
  carrerasController.reactivar,
);
carrerasRouter.post(
  '/:id/coordinador',
  authenticate,
  requirePermission(PERMISOS.carreras.editar),
  carrerasController.asignarCoordinador,
);
carrerasRouter.delete(
  '/:id/coordinador',
  authenticate,
  requirePermission(PERMISOS.carreras.editar),
  carrerasController.removerCoordinador,
);
