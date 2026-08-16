import type { AuthMeResponse } from '@sistema-tutorias/shared';

import { obtenerRolPrincipal } from '@sistema-tutorias/shared';

const RUTAS_POR_ROL: Record<string, string> = {
  admin: '/admin',
  coordinador_general: '/coordinador-general',
  coordinador_carrera: '/coordinador-carrera',
  tutor: '/tutor',
  alumno: '/alumno',
  tomador_asistencia: '/asistencia',
};

export function dashboardPath(user: AuthMeResponse): string {
  const rol = obtenerRolPrincipal(user.roles);
  return RUTAS_POR_ROL[rol] ?? '/login';
}
