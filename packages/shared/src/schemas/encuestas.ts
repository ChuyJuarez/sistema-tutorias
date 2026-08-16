import { z } from 'zod';

import { ALCANCES_ENCUESTA } from '../constants/estados';

export const PreguntaSchema = z
  .discriminatedUnion('tipo', [
    z.object({
      id: z.string().min(1, 'La pregunta requiere un id'),
      tipo: z.literal('opcion_multiple'),
      titulo: z.string().min(1, 'La pregunta requiere un título'),
      opciones: z.array(z.string().min(1)).min(1, 'Debe tener al menos una opción'),
      requerida: z.boolean().default(true),
    }),
    z.object({
      id: z.string().min(1, 'La pregunta requiere un id'),
      tipo: z.literal('escala'),
      titulo: z.string().min(1, 'La pregunta requiere un título'),
      min: z.number().int(),
      max: z.number().int(),
      requerida: z.boolean().default(true),
    }),
    z.object({
      id: z.string().min(1, 'La pregunta requiere un id'),
      tipo: z.literal('texto'),
      titulo: z.string().min(1, 'La pregunta requiere un título'),
      requerida: z.boolean().default(false),
    }),
    z.object({
      id: z.string().min(1, 'La pregunta requiere un id'),
      tipo: z.literal('numerico'),
      titulo: z.string().min(1, 'La pregunta requiere un título'),
      min: z.number().nullable().optional(),
      max: z.number().nullable().optional(),
      requerida: z.boolean().default(true),
    }),
  ])
  .array()
  .min(1, 'La encuesta debe tener al menos una pregunta');

export type Pregunta = z.infer<typeof PreguntaSchema>[number];

export const EncuestaCreateSchema = z
  .object({
    titulo: z.string().trim().min(3, 'El título es obligatorio').max(120),
    descripcion: z.string().trim().min(3, 'La descripción es obligatoria').max(500),
    schema: PreguntaSchema,
    alcance: z.enum(ALCANCES_ENCUESTA),
    carreraId: z.string().nullable().optional(),
    fechaInicio: z.coerce.date(),
    fechaFin: z.coerce.date(),
  })
  .refine((v) => v.fechaFin > v.fechaInicio, {
    message: 'La fecha fin debe ser posterior a la fecha de inicio',
    path: ['fechaFin'],
  })
  .refine((v) => !(v.alcance === 'carrera' && !v.carreraId), {
    message: 'Una encuesta de carrera debe indicar la carrera',
    path: ['carreraId'],
  });
export type EncuestaCreateInput = z.infer<typeof EncuestaCreateSchema>;

export const EncuestaUpdateSchema = z.object({
  titulo: z.string().trim().min(3).max(120).optional(),
  descripcion: z.string().trim().min(3).max(500).optional(),
  schema: PreguntaSchema.optional(),
  alcance: z.enum(ALCANCES_ENCUESTA).optional(),
  carreraId: z.string().nullable().optional(),
  fechaInicio: z.coerce.date().optional(),
  fechaFin: z.coerce.date().optional(),
  activa: z.boolean().optional(),
});
export type EncuestaUpdateInput = z.infer<typeof EncuestaUpdateSchema>;

/** Cuerpo de respuesta: mapeo preguntaId -> valor (validado dinámicamente contra el schema). */
export const RespuestaEncuestaSchema = z.object({
  respuestas: z.record(z.string(), z.unknown()),
});
export type RespuestaEncuestaInput = z.infer<typeof RespuestaEncuestaSchema>;
