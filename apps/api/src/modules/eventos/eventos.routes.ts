import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as eventosController from './eventos.controller';

export const eventosRouter = Router();

eventosRouter.get('/qr/:alumnoId', authenticate, eventosController.qr);
eventosRouter.get('/', authenticate, eventosController.listar);
eventosRouter.get(
  '/:id/alumnos',
  authenticate,
  requirePermission(PERMISOS.eventos.tomarAsistencia),
  eventosController.alumnosEvento,
);
eventosRouter.get('/:id/ocurrencias', authenticate, eventosController.ocurrencias);
eventosRouter.get('/:id', authenticate, eventosController.detalle);
eventosRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.eventos.gestionar),
  eventosController.crear,
);
eventosRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.eventos.gestionar),
  eventosController.editar,
);
eventosRouter.post(
  '/:id/desactivar',
  authenticate,
  requirePermission(PERMISOS.eventos.gestionar),
  eventosController.desactivar,
);
eventosRouter.post(
  '/:id/asistencias/batch',
  authenticate,
  requirePermission(PERMISOS.eventos.tomarAsistencia),
  eventosController.registrarAsistenciaBatch,
);
eventosRouter.post(
  '/:id/asistencias',
  authenticate,
  requirePermission(PERMISOS.eventos.tomarAsistencia),
  eventosController.registrarAsistencia,
);
