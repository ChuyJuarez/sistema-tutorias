import { z } from 'zod';

import { ESTADOS_ALUMNO } from '../constants/estados';

export const AlumnoUpdateSchema = z.object({
  nombre: z.string().trim().min(2).max(80).optional(),
  apellidos: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido').optional(),
  matricula: z.string().trim().min(1).optional(),
  carreraId: z.string().min(1).optional(),
  tutorUserId: z.string().min(1).nullable().optional(),
  estado: z.enum(ESTADOS_ALUMNO).optional(),
  // Override manual de semestre: solo Admin y con permitirEdicionManualSemestre = true.
  semestre: z.number().int().min(1).max(12).optional(),
  permitirEdicionManualSemestre: z.boolean().optional(),
});
export type AlumnoUpdateInput = z.infer<typeof AlumnoUpdateSchema>;

export const AsignarTutorSchema = z.object({
  tutorUserId: z.string().min(1, 'El tutor es obligatorio'),
});
export type AsignarTutorInput = z.infer<typeof AsignarTutorSchema>;

export const ListaAlumnosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  carrera: z.string().optional(),
  semestre: z.coerce.number().int().min(1).optional(),
  estado: z.enum(ESTADOS_ALUMNO).optional(),
  q: z.string().optional(),
});
export type ListaAlumnosQuery = z.infer<typeof ListaAlumnosQuerySchema>;

export const ImportarAlumnosQuerySchema = z.object({
  resultado: z.enum(['json', 'xlsx']).optional(),
});
