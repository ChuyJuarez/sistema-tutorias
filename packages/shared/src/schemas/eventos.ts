import { z } from 'zod';

import { DIAS_SEMANA, TIPOS_EVENTO } from '../constants/estados';

export const DiasSemanaSchema = z.array(z.enum(DIAS_SEMANA)).max(7);

export const EventoCreateSchema = z
  .object({
    nombre: z.string().trim().min(3, 'El nombre es obligatorio').max(120),
    tipo: z.enum(TIPOS_EVENTO),
    carreraId: z.string().nullable().optional(),
    fechaInicio: z.coerce.date(),
    fechaFin: z.coerce.date(),
    // Mínimo 0.25 h (15 min); se acepta cualquier decimal mayor a 0 (el formulario
    // usa step 0.25, pero no se restringe a múltiplos para admitir valores como 1.5, 2, 3).
    horasOtorgadas: z.coerce
      .number()
      .min(0.25, 'Las horas otorgadas deben ser mayores a 0')
      .max(200),
    esRecurrente: z.boolean().optional(),
    // Vacío si esRecurrente es false; se ignora en ese caso.
    diasSemana: DiasSemanaSchema.optional(),
  })
  .refine((v) => v.fechaFin > v.fechaInicio, {
    message: 'La fecha fin debe ser posterior a la fecha de inicio',
    path: ['fechaFin'],
  })
  .refine((v) => !v.esRecurrente || (v.diasSemana && v.diasSemana.length > 0), {
    message: 'Selecciona al menos un día de la semana para el evento recurrente',
    path: ['diasSemana'],
  });
export type EventoCreateInput = z.infer<typeof EventoCreateSchema>;

export const EventoUpdateSchema = z
  .object({
    nombre: z.string().trim().min(3).max(120).optional(),
    tipo: z.enum(TIPOS_EVENTO).optional(),
    carreraId: z.string().nullable().optional(),
    fechaInicio: z.coerce.date().optional(),
    fechaFin: z.coerce.date().optional(),
    horasOtorgadas: z.coerce.number().min(0.25).max(200).optional(),
    esRecurrente: z.boolean().optional(),
    diasSemana: DiasSemanaSchema.optional(),
    activo: z.boolean().optional(),
  })
  .refine(
    (v) => {
      if (v.fechaInicio && v.fechaFin) {
        return v.fechaFin > v.fechaInicio;
      }
      return true;
    },
    {
      message: 'La fecha fin debe ser posterior a la fecha de inicio',
      path: ['fechaFin'],
    },
  )
  .refine(
    (v) => !(v.esRecurrente === true && v.diasSemana !== undefined && v.diasSemana.length === 0),
    {
      message: 'Selecciona al menos un día de la semana para el evento recurrente',
      path: ['diasSemana'],
    },
  );
export type EventoUpdateInput = z.infer<typeof EventoUpdateSchema>;

export const ListaEventosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  tipo: z.enum(TIPOS_EVENTO).optional(),
  carrera: z.string().optional(),
  activo: z.enum(['true', 'false']).optional(),
});
export type ListaEventosQuery = z.infer<typeof ListaEventosQuerySchema>;

export const AsistenciaSchema = z.object({
  qrUuid: z.string().min(1, 'El QR es obligatorio'),
  syncUuid: z.string().min(1, 'El syncUuid es obligatorio'),
  fechaHoraLocal: z.coerce.date(),
});
export type AsistenciaInput = z.infer<typeof AsistenciaSchema>;

export const AsistenciaBatchSchema = z.object({
  asistencias: z.array(AsistenciaSchema).min(1, 'El lote no puede estar vacío').max(500),
});
export type AsistenciaBatchInput = z.infer<typeof AsistenciaBatchSchema>;

export const TopesHorasSchema = z.object({
  deportivo: z.coerce.number().min(0).nullable().optional(),
  academico: z.coerce.number().min(0).nullable().optional(),
  cultural: z.coerce.number().min(0).nullable().optional(),
});
export type TopesHorasInput = z.infer<typeof TopesHorasSchema>;
