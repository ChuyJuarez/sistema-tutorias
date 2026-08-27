export const RANGO_CALIFICACION_MIN = 0;
export const RANGO_CALIFICACION_MAX = 100;

/** Calificación vigente de un alumno en una materia y periodo. */
export interface CalificacionInfo {
  id: string;
  alumnoId: string;
  materiaId: string;
  materiaNombre: string;
  materiaMaestroEncargado: string | null;
  periodoAcademicoId: string;
  periodoAcademicoNombre: string;
  valor: number;
  fecha: string;
  registradoPorUserId: string;
  registradoPor?: { id: string; email: string; nombre: string; apellidos: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReporteMateria {
  materiaId: string;
  materiaNombre: string;
  maestroEncargado: string | null;
  valor: number | null;
  fecha: string | null;
}

export interface ReportePeriodo {
  periodoAcademicoId: string;
  periodoAcademicoNombre: string;
  promedio: number | null;
  materias: ReporteMateria[];
}

export interface ReporteCalificaciones {
  alumnoId: string;
  matricula: string;
  nombre: string;
  apellidos: string;
  carrera: { id: string; nombre: string };
  promedioGeneral: number | null;
  periodos: ReportePeriodo[];
}

export interface FilaCalificacionImportada {
  fila: number;
  matricula: string;
  materia: string;
  periodo: string;
  valor: number;
}

export interface FilaCalificacionError {
  fila: number;
  matricula: string;
  motivo: string;
}

export interface ResultadoImportacionCalificaciones {
  creadas: number;
  actualizadas: number;
  filas: FilaCalificacionImportada[];
  errores: FilaCalificacionError[];
}
