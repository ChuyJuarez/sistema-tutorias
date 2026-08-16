export interface SesionTutoriaInfo {
  id: string;
  alumnoId: string;
  tutorId: string;
  fecha: string;
  modalidad: string;
  motivo: string;
  notas: string;
  planSeguimiento: string;
  proximaCitaFecha: string | null;
  createdAt: string;
  alumno?: {
    id: string;
    matricula: string;
    user: { id: string; email: string; nombre: string; apellidos: string };
  } | null;
  tutor?: { id: string; email: string; nombre: string; apellidos: string } | null;
}

export interface AlumnoSinSesionInfo {
  alumnoId: string;
  matricula: string;
  semestre: number;
  estado: string;
  nombre: string;
  apellidos: string;
  email: string;
  carrera: { id: string; nombre: string };
  tutor?: { id: string; email: string; nombre: string; apellidos: string } | null;
  ultimaSesionFecha: string | null;
}

export interface SesionesPorTutor {
  tutorId: string;
  tutorNombre: string;
  total: number;
}
