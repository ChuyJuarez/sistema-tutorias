import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as encuestasController from './encuestas.controller';

export const indicadoresRouter = Router();

indicadoresRouter.get(
  '/socioeconomicos',
  authenticate,
  requirePermission(PERMISOS.encuestas.verAgregados),
  encuestasController.indicadores,
);
