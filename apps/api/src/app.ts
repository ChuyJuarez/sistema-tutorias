import 'dotenv/config';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { HealthResponseSchema } from '@sistema-tutorias/shared';

import { prisma } from './lib/prisma';
import { errorHandler } from './middlewares/error-handler';
import { rateLimit as rateLimitGlobal } from './middlewares/rate-limit';
import { sanitizarEntrada } from './middlewares/sanitizar-entrada';
import { alumnosRouter } from './modules/alumnos/alumnos.routes';
import { authRouter } from './modules/auth/auth.routes';
import { calificacionesRouter } from './modules/calificaciones/calificaciones.routes';
import { carrerasRouter } from './modules/carreras/carreras.routes';
import { configuracionRouter } from './modules/configuracion/configuracion.routes';
import { dashboardsRouter } from './modules/dashboards/dashboards.routes';
import { encuestasRouter } from './modules/encuestas/encuestas.routes';
import { indicadoresRouter } from './modules/encuestas/indicadores.routes';
import { eventosRouter } from './modules/eventos/eventos.routes';
import { historialRouter } from './modules/historial/historial.routes';
import { periodosRouter } from './modules/periodos/periodos.routes';
import { reportesRouter } from './modules/reportes/reportes.routes';
import { sesionesRouter } from './modules/sesiones/sesiones.routes';
import { usuariosRouter } from './modules/usuarios/usuarios.routes';

export const app = express();

const esProduccion = process.env.NODE_ENV === 'production';

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

// Cabeceras de seguridad (helmet). CSP solo en producción; en dev se desactiva para no
// romper Vite/HMR. En producción el CSP se ajusta vía PUBLIC_API_URL (origen del API).
const cspDirectives: Record<string, string[]> = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'],
  fontSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  frameAncestors: ["'none'"],
};
const apiPublic = process.env.PUBLIC_API_URL;
cspDirectives.connectSrc = ["'self'", ...(apiPublic ? [apiPublic] : [])];

app.use(
  helmet({
    contentSecurityPolicy: esProduccion ? { directives: cspDirectives } : false,
  }),
);
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());
app.use(sanitizarEntrada);

// Rate limiting global por IP (además de los específicos de /auth).
const GLOBAL_MAX = Number(process.env.GLOBAL_RATE_LIMIT_MAX ?? 1000);
const GLOBAL_WINDOW = Number(process.env.GLOBAL_RATE_LIMIT_WINDOW_SECONDS ?? 15 * 60);
app.use(rateLimitGlobal({ keyPrefix: 'global', max: GLOBAL_MAX, windowSeconds: GLOBAL_WINDOW }));

app.get('/health', async (_req, res) => {
  let db: 'connected' | 'disconnected' = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = 'connected';
  } catch {
    db = 'disconnected';
  }
  res.json(HealthResponseSchema.parse({ status: 'ok', db }));
});

app.use('/auth', authRouter);
app.use('/calificaciones', calificacionesRouter);
app.use('/carreras', carrerasRouter);
app.use('/usuarios', usuariosRouter);
app.use('/alumnos', alumnosRouter);
app.use('/configuracion', configuracionRouter);
app.use('/dashboard', dashboardsRouter);
app.use('/encuestas', encuestasRouter);
app.use('/eventos', eventosRouter);
app.use('/historial', historialRouter);
app.use('/indicadores', indicadoresRouter);
app.use('/periodos', periodosRouter);
app.use('/reportes', reportesRouter);
app.use('/sesiones', sesionesRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use(errorHandler);
