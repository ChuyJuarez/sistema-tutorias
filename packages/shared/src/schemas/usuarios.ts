import { z } from 'zod';

import { ROLES } from '../constants/roles';

const ROLES_ALTA = [
  ROLES.ADMIN,
  ROLES.COORDINADOR_GENERAL,
  ROLES.COORDINADOR_CARRERA,
  ROLES.TUTOR,
  ROLES.ALUMNO,
  ROLES.TOMADOR_ASISTENCIA,
] as const;

export const UsuarioCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido'),
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(80),
  apellidos: z.string().trim().min(2, 'Los apellidos deben tener al menos 2 caracteres').max(80),
  roles: z.array(z.enum(ROLES_ALTA)).min(1, 'Debe asignar al menos un rol'),
  carreraId: z.string().min(1).optional(),
  matricula: z.string().trim().min(1, 'La matrícula es obligatoria').optional(),
  semestreInicial: z.number().int().min(1).max(12).optional(),
  tutorUserId: z.string().min(1).optional(),
});
export type UsuarioCreateInput = z.infer<typeof UsuarioCreateSchema>;

export const UsuarioUpdateSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido').optional(),
  nombre: z.string().trim().min(2).max(80).optional(),
  apellidos: z.string().trim().min(2).max(80).optional(),
  activo: z.boolean().optional(),
  roles: z.array(z.enum(ROLES_ALTA)).min(1).optional(),
  carreraId: z.string().min(1).nullable().optional(),
  matricula: z.string().trim().min(1).optional(),
  semestreInicial: z.number().int().min(1).max(12).optional(),
});
export type UsuarioUpdateInput = z.infer<typeof UsuarioUpdateSchema>;

export const ListaUsuariosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  carrera: z.string().optional(),
  rol: z.string().optional(),
  estado: z.enum(['activo', 'inactivo']).optional(),
  q: z.string().optional(),
});
export type ListaUsuariosQuery = z.infer<typeof ListaUsuariosQuerySchema>;

export const RestablecerPasswordSchema = z.object({});
export type RestablecerPasswordInput = z.infer<typeof RestablecerPasswordSchema>;
