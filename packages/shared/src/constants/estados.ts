export const ESTADOS_ALUMNO = ['activo', 'baja', 'egresado'] as const;

export type EstadoAlumno = (typeof ESTADOS_ALUMNO)[number];

export const ESTADO_ALUMNO = {
  ACTIVO: 'activo',
  BAJA: 'baja',
  EGRESADO: 'egresado',
} satisfies Record<string, EstadoAlumno>;

export const ESTADOS_PERIODO = ['planeado', 'activo', 'cerrado'] as const;

export type EstadoPeriodo = (typeof ESTADOS_PERIODO)[number];

export const ESTADO_PERIODO = {
  PLANEADO: 'planeado',
  ACTIVO: 'activo',
  CERRADO: 'cerrado',
} satisfies Record<string, EstadoPeriodo>;

export const TIPOS_HISTORIAL = ['academico', 'psicologico', 'conducta', 'otro'] as const;

export type TipoHistorial = (typeof TIPOS_HISTORIAL)[number];

export const NIVELES_CONFIDENCIALIDAD = ['normal', 'alto'] as const;

export type NivelConfidencialidad = (typeof NIVELES_CONFIDENCIALIDAD)[number];

export const TIPOS_EVENTO = ['deportivo', 'academico', 'cultural'] as const;

export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export const ORIGENES_ASISTENCIA = ['online', 'sync_offline'] as const;

export type OrigenAsistencia = (typeof ORIGENES_ASISTENCIA)[number];

export const TIPOS_PREGUNTA = ['opcion_multiple', 'escala', 'texto', 'numerico'] as const;

export type TipoPregunta = (typeof TIPOS_PREGUNTA)[number];

export const ALCANCES_ENCUESTA = ['facultad', 'carrera'] as const;

export type AlcanceEncuesta = (typeof ALCANCES_ENCUESTA)[number];

export const DIAS_SEMANA = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'] as const;

export type DiaSemana = (typeof DIAS_SEMANA)[number];

export const ETIQUETA_DIA: Record<DiaSemana, string> = {
  LUN: 'Lunes',
  MAR: 'Martes',
  MIE: 'Miércoles',
  JUE: 'Jueves',
  VIE: 'Viernes',
  SAB: 'Sábado',
  DOM: 'Domingo',
};
