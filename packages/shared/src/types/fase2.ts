import type { AlumnoInfo, TutorInfo } from './auth';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PeriodoAcademicoInfo {
  id: string;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  avanceSemestreEjecutado: boolean;
}

export interface UsuarioAdmin {
  id: string;
  email: string;
  nombre: string;
  apellidos: string;
  activo: boolean;
  debeCambiarPassword: boolean;
  createdAt: string;
  roles: { id: string; nombre: string }[];
  carrera?: { id: string; nombre: string } | null;
  alumno?: AlumnoInfo | null;
  tutor?: TutorInfo | null;
}

export interface AlumnoDetail {
  id: string;
  userId: string;
  carreraId: string;
  matricula: string;
  semestre: number;
  tutorUserId: string | null;
  qrUuid: string;
  estado: string;
  user: {
    id: string;
    email: string;
    nombre: string;
    apellidos: string;
    activo: boolean;
  };
  carrera: { id: string; nombre: string; facultad: string };
  tutor?: { id: string; email: string; nombre: string; apellidos: string } | null;
}

export interface AlumnoResumenLista {
  userId: string;
  matricula: string;
  semestre: number;
  estado: string;
  qrUuid: string;
  user: { id: string; email: string; nombre: string; apellidos: string; activo: boolean };
  carrera: { id: string; nombre: string };
  tutor?: { user: { id: string; email: string; nombre: string; apellidos: string } } | null;
}

export interface FilaImportacionCreada {
  fila: number;
  matricula: string;
  correo: string;
  contrasenaTemporal: string;
}

export interface FilaImportacionError {
  fila: number;
  motivo: string;
}

export interface ResultadoImportacion {
  creados: FilaImportacionCreada[];
  errores: FilaImportacionError[];
}

export interface PasswordResetLogInfo {
  id: string;
  userId: string;
  ejecutadoPor: string;
  fecha: string;
}
