import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  db: z.enum(['connected', 'disconnected']).optional(),
});

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
});

export * from './alumnos';
export * from './auth';
export * from './calificaciones';
export * from './carreras';
export * from './encuestas';
export * from './eventos';
export * from './historial';
export * from './materias';
export * from './periodos';
export * from './sesiones';
export * from './usuarios';
