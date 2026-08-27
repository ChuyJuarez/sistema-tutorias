import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';
import multer from 'multer';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as calificacionesController from './calificaciones.controller';

export const calificacionesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

calificacionesRouter.post(
  '/importar',
  authenticate,
  requirePermission(PERMISOS.calificaciones.editar),
  upload.single('archivo'),
  calificacionesController.importar,
);
calificacionesRouter.get(
  '/exportar',
  authenticate,
  requirePermission(PERMISOS.calificaciones.ver),
  calificacionesController.exportar,
);
