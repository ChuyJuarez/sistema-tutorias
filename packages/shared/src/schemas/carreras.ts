import { z } from 'zod';

export const CarreraCreateSchema = z.object({
  nombre: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(120),
  facultad: z.string().trim().min(3, 'La facultad debe tener al menos 3 caracteres').max(120),
});
export type CarreraCreateInput = z.infer<typeof CarreraCreateSchema>;

export const CarreraUpdateSchema = CarreraCreateSchema.partial();
export type CarreraUpdateInput = z.infer<typeof CarreraUpdateSchema>;

export const AsignarCoordinadorSchema = z.object({
  userId: z.string().min(1, 'El usuario es obligatorio'),
});
export type AsignarCoordinadorInput = z.infer<typeof AsignarCoordinadorSchema>;
