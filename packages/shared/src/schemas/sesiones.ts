import { z } from 'zod';

export const MODALIDADES_SESION = ['presencial', 'virtual'] as const;

export const SesionCreateSchema = z.object({
  alumnoId: z.string().min(1, 'El alumno es obligatorio'),
  fecha: z.coerce.date(),
  modalidad: z.enum(MODALIDADES_SESION).default('presencial'),
  motivo: z.string().trim().min(3, 'El motivo es obligatorio'),
  notas: z.string().trim().min(1, 'Las notas son obligatorias'),
  planSeguimiento: z.string().trim().min(1, 'El plan de seguimiento es obligatorio'),
  proximaCitaFecha: z.coerce.date().nullable().optional(),
});
export type SesionCreateInput = z.infer<typeof SesionCreateSchema>;

export const SesionUpdateSchema = z.object({
  fecha: z.coerce.date().optional(),
  modalidad: z.enum(MODALIDADES_SESION).optional(),
  motivo: z.string().trim().min(3).optional(),
  notas: z.string().trim().min(1).optional(),
  planSeguimiento: z.string().trim().min(1).optional(),
  proximaCitaFecha: z.coerce.date().nullable().optional(),
});
export type SesionUpdateInput = z.infer<typeof SesionUpdateSchema>;

export const ListaSesionesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  alumnoId: z.string().optional(),
  tutorId: z.string().optional(),
  carrera: z.string().optional(),
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
});
export type ListaSesionesQuery = z.infer<typeof ListaSesionesQuerySchema>;

export const SinSesionQuerySchema = z.object({
  dias: z.coerce.number().int().min(1).max(365).default(30),
  carrera: z.string().optional(),
});
export type SinSesionQuery = z.infer<typeof SinSesionQuerySchema>;
