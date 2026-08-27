import { z } from 'zod';

import { RANGO_CALIFICACION_MAX, RANGO_CALIFICACION_MIN } from '../types/calificaciones';

/**
 * Rango válido de calificaciones: 0-100 (no existía una convención previa en el
 * sistema; decisión documentada en docs/ESTADO.md Fase 11). Acepta hasta 2 decimales.
 */
export const ValorCalificacionSchema = z
  .number()
  .min(RANGO_CALIFICACION_MIN, `El valor mínimo es ${RANGO_CALIFICACION_MIN}`)
  .max(RANGO_CALIFICACION_MAX, `El valor máximo es ${RANGO_CALIFICACION_MAX}`);

export const CalificacionUpsertSchema = z.object({
  materiaId: z.string().min(1, 'La materia es obligatoria'),
  periodoAcademicoId: z.string().min(1, 'El periodo académico es obligatorio'),
  valor: ValorCalificacionSchema,
  fecha: z.coerce.date().optional(),
});
export type CalificacionUpsertInput = z.infer<typeof CalificacionUpsertSchema>;

export const CalificacionUpdateSchema = z.object({
  materiaId: z.string().min(1).optional(),
  periodoAcademicoId: z.string().min(1).optional(),
  valor: ValorCalificacionSchema.optional(),
  fecha: z.coerce.date().optional(),
});
export type CalificacionUpdateInput = z.infer<typeof CalificacionUpdateSchema>;

export const ListaCalificacionesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(100),
  periodoAcademicoId: z.string().optional(),
  materiaId: z.string().optional(),
});
export type ListaCalificacionesQuery = z.infer<typeof ListaCalificacionesQuerySchema>;

export const FiltrosExportacionCalificacionesSchema = z.object({
  carrera: z.string().optional(),
  materia: z.string().optional(),
  periodoAcademico: z.string().optional(),
  matricula: z.string().optional(),
  alumno: z.string().optional(),
});
export type FiltrosExportacionCalificaciones = z.infer<
  typeof FiltrosExportacionCalificacionesSchema
>;
