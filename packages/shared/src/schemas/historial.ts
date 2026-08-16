import { z } from 'zod';

import { NIVELES_CONFIDENCIALIDAD, TIPOS_HISTORIAL } from '../constants/estados';

export const HistorialCreateSchema = z.object({
  alumnoId: z.string().min(1, 'El alumno es obligatorio'),
  tipo: z.enum(TIPOS_HISTORIAL),
  fecha: z.coerce.date().optional(),
  descripcion: z.string().trim().min(3, 'La descripción es obligatoria'),
  nivelConfidencialidad: z.enum(NIVELES_CONFIDENCIALIDAD).default('normal'),
});
export type HistorialCreateInput = z.infer<typeof HistorialCreateSchema>;

export const HistorialUpdateSchema = z.object({
  tipo: z.enum(TIPOS_HISTORIAL).optional(),
  fecha: z.coerce.date().optional(),
  descripcion: z.string().trim().min(3).optional(),
  nivelConfidencialidad: z.enum(NIVELES_CONFIDENCIALIDAD).optional(),
});
export type HistorialUpdateInput = z.infer<typeof HistorialUpdateSchema>;

export const ListaHistorialQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  tipo: z.enum(TIPOS_HISTORIAL).optional(),
});
export type ListaHistorialQuery = z.infer<typeof ListaHistorialQuerySchema>;
