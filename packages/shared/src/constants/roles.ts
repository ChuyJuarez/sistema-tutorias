export const ROLES = {
  ADMIN: 'admin',
  COORDINADOR_GENERAL: 'coordinador_general',
  COORDINADOR_CARRERA: 'coordinador_carrera',
  TUTOR: 'tutor',
  ALUMNO: 'alumno',
  TOMADOR_ASISTENCIA: 'tomador_asistencia',
} as const;

export type NombreRol = (typeof ROLES)[keyof typeof ROLES];

export const NOMBRES_ROL: NombreRol[] = Object.values(ROLES);

/** Prioridad para resolver el rol principal de un usuario (mayor = principal). */
export const PRIORIDAD_ROL: Record<NombreRol, number> = {
  [ROLES.ADMIN]: 6,
  [ROLES.COORDINADOR_GENERAL]: 5,
  [ROLES.COORDINADOR_CARRERA]: 4,
  [ROLES.TUTOR]: 3,
  [ROLES.ALUMNO]: 2,
  [ROLES.TOMADOR_ASISTENCIA]: 1,
};

/** Resuelve el nombre del rol principal de un usuario según la jerarquía definida. */
export function obtenerRolPrincipal(roles: Array<{ nombre: string }>): string {
  if (roles.length === 0) {
    return '';
  }
  return roles.reduce(
    (actual, r) =>
      (PRIORIDAD_ROL[r.nombre as NombreRol] ?? 0) > (PRIORIDAD_ROL[actual as NombreRol] ?? 0)
        ? r.nombre
        : actual,
    roles[0]!.nombre,
  );
}
