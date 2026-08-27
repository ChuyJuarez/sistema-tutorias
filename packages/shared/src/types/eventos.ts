import type { DiaSemana } from '../constants/estados';

export type ResultadoAsistencia =
  | 'creado'
  | 'ya_existente'
  | 'ya_registrado_hoy'
  | 'dia_no_valido'
  | 'error';

export interface EventoInfo {
  id: string;
  nombre: string;
  tipo: string;
  carreraId: string | null;
  carrera?: { id: string; nombre: string } | null;
  fechaInicio: string;
  fechaFin: string;
  horasOtorgadas: number;
  esRecurrente: boolean;
  diasSemana: DiaSemana[];
  activo: boolean;
  creadoPorUserId: string;
  _count?: { asistencias: number };
}

export interface AsistenciaResultado {
  resultado: ResultadoAsistencia;
  motivo?: string;
  asistencia?: {
    id: string;
    eventoId: string;
    alumnoId: string;
    fechaHoraLocal: string;
    origen: string;
  };
}

export interface AsistenciaBatchResultado {
  index: number;
  resultado: ResultadoAsistencia;
  motivo?: string;
}

/** Una fecha válida de un evento recurrente (calculada al vuelo). */
export interface OcurrenciaEvento {
  fecha: string;
  diaSemana: DiaSemana;
}

export interface HorasPorTipo {
  tipo: string;
  horas: number;
  tope: number | null;
  horasAplicadas: number;
}

export interface HorasExtracurriculares {
  porTipo: HorasPorTipo[];
  total: number;
}

export interface TopesHoras {
  deportivo: number | null;
  academico: number | null;
  cultural: number | null;
}

/** Roster de alumnos con QR para la app de asistencia offline. */
export interface AlumnoRosterItem {
  alumnoId: string;
  matricula: string;
  qrUuid: string;
  nombre: string;
  apellidos: string;
}
