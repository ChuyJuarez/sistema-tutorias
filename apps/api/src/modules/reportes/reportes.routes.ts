import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as reportesController from './reportes.controller';

export const reportesRouter = Router();

reportesRouter.get(
  '/asistencias',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  reportesController.asistencias,
);
reportesRouter.get(
  '/horas',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  reportesController.horas,
);
reportesRouter.get(
  '/sesiones',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  reportesController.sesiones,
);
reportesRouter.get(
  '/encuestas',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  reportesController.encuestas,
);
reportesRouter.get(
  '/carrera.pdf',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  reportesController.carreraPdf,
);
