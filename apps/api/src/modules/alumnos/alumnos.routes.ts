import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';
import multer from 'multer';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import { historialSesiones, sinSesion } from '../sesiones/sesiones.controller';
import { horasExtracurriculares } from '../eventos/eventos.controller';
import * as historialController from '../historial/historial.controller';
import * as alumnosController from './alumnos.controller';

export const alumnosRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

alumnosRouter.get(
  '/plantilla-importacion',
  authenticate,
  requirePermission(PERMISOS.alumnos.importar),
  alumnosController.plantillaImportacion,
);
alumnosRouter.post(
  '/importar',
  authenticate,
  requirePermission(PERMISOS.alumnos.importar),
  upload.single('archivo'),
  alumnosController.importar,
);
alumnosRouter.get(
  '/importacion/resultado/:resultadoId',
  authenticate,
  requirePermission(PERMISOS.alumnos.importar),
  alumnosController.resultadoImportacion,
);
alumnosRouter.get(
  '/exportar',
  authenticate,
  requirePermission(PERMISOS.alumnos.exportar),
  alumnosController.exportar,
);
alumnosRouter.get(
  '/',
  authenticate,
  requirePermission(PERMISOS.alumnos.ver),
  alumnosController.listar,
);
alumnosRouter.get('/sin-sesion', authenticate, requirePermission(PERMISOS.tutoria.ver), sinSesion);
alumnosRouter.get('/:alumnoId/sesiones', authenticate, historialSesiones);
alumnosRouter.get('/:alumnoId/historial', authenticate, historialController.listarPorAlumno);
alumnosRouter.get('/:alumnoId/horas-extracurriculares', authenticate, horasExtracurriculares);
alumnosRouter.get(
  '/:alumnoId/historial/auditoria',
  authenticate,
  requirePermission(PERMISOS.historial.auditar),
  historialController.auditoria,
);
alumnosRouter.get(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.alumnos.ver),
  alumnosController.detalle,
);
alumnosRouter.post(
  '/:id/asignar-tutor',
  authenticate,
  requirePermission(PERMISOS.alumnos.editar),
  alumnosController.asignarTutor,
);
alumnosRouter.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISOS.alumnos.editar),
  alumnosController.editar,
);
