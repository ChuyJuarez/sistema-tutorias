import type { Pregunta } from '../schemas/encuestas';

export interface EncuestaInfo {
  id: string;
  titulo: string;
  descripcion: string;
  schema: Pregunta[];
  alcance: string;
  carreraId: string | null;
  carrera?: { id: string; nombre: string } | null;
  activa: boolean;
  fechaInicio: string;
  fechaFin: string;
  creadaPorUserId: string;
  _count?: { respuestas: number };
  respondida?: boolean;
}

export interface ResultadoPregunta {
  preguntaId: string;
  titulo: string;
  tipo: string;
  total: number;
  respondidas: number;
  distribucion?: Record<string, number>;
  opciones?: string[];
  promedio?: number | null;
  min?: number | null;
  max?: number | null;
}

export interface ResultadosEncuesta {
  encuesta: {
    id: string;
    titulo: string;
    descripcion: string;
    alcance: string;
    totalRespuestas: number;
  };
  preguntas: ResultadoPregunta[];
}

export interface RespuestaDetalle {
  alumnoId: string;
  matricula: string;
  nombre: string;
  apellidos: string;
  fecha: string;
  respuestas: Record<string, unknown>;
}

export interface IndicadorEncuesta {
  encuestaId: string;
  titulo: string;
  alcance: string;
  totalRespuestas: number;
  preguntas: ResultadoPregunta[];
}

export interface IndicadoresSocioeconomicos {
  encuestas: IndicadorEncuesta[];
}
