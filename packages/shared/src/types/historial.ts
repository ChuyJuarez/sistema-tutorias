export interface HistorialAlumnoInfo {
  id: string;
  alumnoId: string;
  tipo: string;
  fecha: string;
  descripcion: string;
  registradoPorUserId: string;
  nivelConfidencialidad: string;
  createdAt: string;
  registradoPor?: { id: string; email: string; nombre: string; apellidos: string } | null;
}

export interface HistorialAccesoLogInfo {
  id: string;
  historialId: string;
  userId: string;
  fecha: string;
  accion: string;
  user?: { id: string; email: string; nombre: string; apellidos: string } | null;
  historial?: {
    id: string;
    tipo: string;
    fecha: string;
    descripcion: string;
    nivelConfidencialidad: string;
  } | null;
}
