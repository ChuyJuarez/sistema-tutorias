import type { RoleInfo } from '@sistema-tutorias/shared';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        user: {
          id: string;
          email: string;
          nombre: string;
          apellidos: string;
          activo: boolean;
          debeCambiarPassword: boolean;
        };
        roles: RoleInfo[];
        permisos: string[];
      };
    }
  }
}

export {};
