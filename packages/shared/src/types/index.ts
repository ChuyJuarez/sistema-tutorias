export interface HealthResponse {
  status: 'ok' | 'error';
  db?: 'connected' | 'disconnected';
}

export * from './auth';
export * from './calificaciones';
export * from './dashboards';
export * from './encuestas';
export * from './eventos';
export * from './fase2';
export * from './historial';
export * from './materias';
export * from './sesiones';
