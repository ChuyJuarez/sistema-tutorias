import { z } from 'zod';

import { ESTADOS_PERIODO } from '../constants/estados';

export const PeriodoCreateSchema = z
  .object({
    nombre: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(80),
    fechaInicio: z.coerce.date(),
    fechaFin: z.coerce.date(),
  })
  .refine((v) => v.fechaFin > v.fechaInicio, {
    message: 'La fecha fin debe ser posterior a la fecha de inicio',
    path: ['fechaFin'],
  });
export type PeriodoCreateInput = z.infer<typeof PeriodoCreateSchema>;

export const PeriodoUpdateSchema = z
  .object({
    nombre: z.string().trim().min(3).max(80).optional(),
    fechaInicio: z.coerce.date().optional(),
    fechaFin: z.coerce.date().optional(),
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
  );
export type PeriodoUpdateInput = z.infer<typeof PeriodoUpdateSchema>;

export const PeriodoQuerySchema = z.object({
  estado: z.enum(ESTADOS_PERIODO).optional(),
});
export type PeriodoQuery = z.infer<typeof PeriodoQuerySchema>;
