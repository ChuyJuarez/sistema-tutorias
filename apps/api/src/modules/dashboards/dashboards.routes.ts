import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as dashboardsController from './dashboards.controller';

export const dashboardsRouter = Router();

dashboardsRouter.get(
  '/global',
  authenticate,
  requirePermission(PERMISOS.reportes.ver),
  dashboardsController.global,
);
dashboardsRouter.get('/tutor', authenticate, dashboardsController.tutor);
dashboardsRouter.get('/alumno', authenticate, dashboardsController.alumno);
