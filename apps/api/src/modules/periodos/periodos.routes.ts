import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as periodosController from './periodos.controller';

export const periodosRouter = Router();

periodosRouter.get('/', authenticate, periodosController.listar);
periodosRouter.post(
  '/',
  authenticate,
  requirePermission(PERMISOS.periodos.gestionar),
  periodosController.crear,
);
periodosRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.periodos.gestionar),
  periodosController.editar,
);
periodosRouter.post(
  '/:id/activar',
  authenticate,
  requirePermission(PERMISOS.periodos.gestionar),
  periodosController.activar,
);
