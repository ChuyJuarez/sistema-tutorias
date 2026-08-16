import type { HorasExtracurriculares } from './eventos';
import type { SesionTutoriaInfo } from './sesiones';

export interface AlumnosPorCarrera {
  carreraId: string;
  carreraNombre: string;
  total: number;
}

export interface AvanceEncuesta {
  encuestaId: string;
  titulo: string;
  respondidas: number;
  totalAlumnos: number;
  porcentaje: number;
}

export interface DashboardGlobal {
  alumnosActivos: number;
  alumnosPorCarrera: AlumnosPorCarrera[];
  sesionesTotales: number;
  asistenciasEvento: number;
  horasExtracurriculares: number;
  horasExtracurricularesAplicadas: number;
  avanceEncuestas: AvanceEncuesta[];
}

export interface AlumnoTutorResumen {
  alumnoId: string;
  matricula: string;
  nombre: string;
  apellidos: string;
  semestre: number;
  ultimaSesion: string | null;
  horasExtracurriculares: number;
  alerta: boolean;
}

export interface DashboardTutor {
  tutorId: string;
  alumnosCount: number;
  sesionesTotales: number;
  horasTotales: number;
  alumnos: AlumnoTutorResumen[];
}

export interface DashboardAlumno {
  alumnoId: string;
  horas: HorasExtracurriculares;
  ultimasSesiones: SesionTutoriaInfo[];
  encuestasPendientes: number;
}
