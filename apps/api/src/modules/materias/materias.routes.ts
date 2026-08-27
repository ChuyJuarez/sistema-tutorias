import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as materiasController from './materias.controller';

/**
 * Router de materias montado dentro del router de carreras como
 * `/carreras/:carreraId/materias`. `mergeParams` es necesario para que
 * `req.params.carreraId` (definido en el router padre) esté disponible aquí.
 */
export const materiasRouter = Router({ mergeParams: true });

materiasRouter.get('/', authenticate, materiasController.listar);
materiasRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.materias.gestionar),
  materiasController.crear,
);
materiasRouter.patch(
  '/:materiaId',
  authenticate,
  requirePermission(PERMISOS.materias.gestionar),
  materiasController.editar,
);
materiasRouter.delete(
  '/:materiaId',
  authenticate,
  requirePermission(PERMISOS.materias.gestionar),
  materiasController.eliminar,
);
