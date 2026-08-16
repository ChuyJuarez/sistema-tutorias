export interface EventoInfo {
  id: string;
  nombre: string;
  tipo: string;
  carreraId: string | null;
  carrera?: { id: string; nombre: string } | null;
  fechaInicio: string;
  fechaFin: string;
  horasOtorgadas: number;
  activo: boolean;
  creadoPorUserId: string;
  _count?: { asistencias: number };
}

export interface AsistenciaResultado {
  resultado: 'creado' | 'ya_existente' | 'error';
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
  resultado: 'creado' | 'ya_existente' | 'error';
  motivo?: string;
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
