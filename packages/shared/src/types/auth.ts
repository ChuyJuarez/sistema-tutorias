export interface UserPublico {
  id: string;
  email: string;
  nombre: string;
  apellidos: string;
  activo: boolean;
  debeCambiarPassword: boolean;
}

export interface RoleInfo {
  id: string;
  nombre: string;
}

export interface PermissionInfo {
  id: string;
  recurso: string;
  accion: string;
  descripcion: string;
}

export interface CarreraInfo {
  id: string;
  nombre: string;
  facultad: string;
  activa: boolean;
  coordinadorUserId: string | null;
  coordinador?: { id: string; email: string; nombre: string; apellidos: string } | null;
  _count?: { alumnos: number };
}

export interface AlumnoInfo {
  id: string;
  userId: string;
  carreraId: string;
  matricula: string;
  semestre: number;
  tutorUserId: string | null;
  qrUuid: string;
  estado: string;
}

export interface TutorInfo {
  userId: string;
  carreraId: string;
}

export interface AuthMeResponse extends UserPublico {
  roles: RoleInfo[];
  permisos: string[];
  carreraCoordinada: { id: string; nombre: string } | null;
  alumnoId: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthMeResponse;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}
