import { z } from 'zod';

export const PasswordPolicySchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .regex(/[A-Z]/, 'La contraseña debe contener al menos una letra mayúscula')
  .regex(/[0-9]/, 'La contraseña debe contener al menos un número');

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const ChangePasswordSchema = z.object({
  passwordActual: z.string().min(1, 'La contraseña actual es obligatoria'),
  passwordNueva: PasswordPolicySchema,
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido'),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'El token es obligatorio'),
  password: PasswordPolicySchema,
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const LoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    nombre: z.string(),
    apellidos: z.string(),
    activo: z.boolean(),
    debeCambiarPassword: z.boolean(),
    roles: z.array(z.object({ id: z.string(), nombre: z.string() })),
    permisos: z.array(z.string()),
    carreraCoordinada: z.object({ id: z.string(), nombre: z.string() }).nullable(),
    alumnoId: z.string().nullable(),
  }),
});

export const RefreshResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});

export const AuthMeResponseSchema = LoginResponseSchema.shape.user;
