import { Router } from 'express';

import { PERMISOS } from '@sistema-tutorias/shared';
import multer from 'multer';

import { authenticate } from '../../middlewares/authenticate';
import { requirePermission } from '../../middlewares/require-permission';
import * as calificacionesController from '../calificaciones/calificaciones.controller';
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
alumnosRouter.get(
  '/plantilla-importacion-calificaciones',
  authenticate,
  requirePermission(PERMISOS.calificaciones.editar),
  calificacionesController.plantillaImportacion,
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
alumnosRouter.get(
  '/:alumnoId/calificaciones',
  authenticate,
  requirePermission(PERMISOS.calificaciones.ver),
  calificacionesController.historial,
);
alumnosRouter.post(
  '/:alumnoId/calificaciones',
  authenticate,
  requirePermission(PERMISOS.calificaciones.editar),
  calificacionesController.upsert,
);
alumnosRouter.patch(
  '/:alumnoId/calificaciones/:calificacionId',
  authenticate,
  requirePermission(PERMISOS.calificaciones.editar),
  calificacionesController.editar,
);
alumnosRouter.get(
  '/:alumnoId/reporte-calificaciones',
  authenticate,
  requirePermission(PERMISOS.calificaciones.ver),
  calificacionesController.reporte,
);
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
