import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as encuestasController from './encuestas.controller';

export const encuestasRouter = Router();

encuestasRouter.get(
  '/',
  authenticate,
  requirePermission(PERMISOS.encuestas.gestionar),
  encuestasController.listar,
);
encuestasRouter.get('/activas', authenticate, encuestasController.activas);
encuestasRouter.get(
  '/resultados',
  authenticate,
  requirePermission(PERMISOS.encuestas.verAgregados),
  encuestasController.visibles,
);
encuestasRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.encuestas.gestionar),
  encuestasController.crear,
);
encuestasRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.encuestas.gestionar),
  encuestasController.editar,
);
encuestasRouter.post(
  '/:id/desactivar',
  authenticate,
  requirePermission(PERMISOS.encuestas.gestionar),
  encuestasController.desactivar,
);
encuestasRouter.post('/:id/respuestas', authenticate, encuestasController.responder);
encuestasRouter.get(
  '/:id/resultados',
  authenticate,
  requirePermission(PERMISOS.encuestas.verAgregados),
  encuestasController.resultados,
);
encuestasRouter.get(
  '/:id/resultados/detalle',
  authenticate,
  requirePermission(PERMISOS.encuestas.verAgregados),
  encuestasController.detalleResultados,
);
