import { z } from 'zod';

export const MateriaCreateSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre de la materia debe tener al menos 3 caracteres')
    .max(120),
  // Dato meramente informativo: no crea usuario ni permisos.
  nombreMaestroEncargado: z.string().trim().max(160).nullish(),
});
export type MateriaCreateInput = z.infer<typeof MateriaCreateSchema>;

export const MateriaUpdateSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre de la materia debe tener al menos 3 caracteres')
    .max(120)
    .optional(),
  nombreMaestroEncargado: z.string().trim().max(160).nullable().optional(),
  activa: z.boolean().optional(),
});
export type MateriaUpdateInput = z.infer<typeof MateriaUpdateSchema>;

export const ListaMateriasQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  activa: z.enum(['true', 'false']).optional(),
});
export type ListaMateriasQuery = z.infer<typeof ListaMateriasQuerySchema>;
