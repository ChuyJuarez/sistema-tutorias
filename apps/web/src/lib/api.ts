import type {
  AlumnoDetail,
  AlumnoSinSesionInfo,
  AsistenciaResultado,
  AuthMeResponse,
  CalificacionInfo,
  CarreraInfo,
  ChangePasswordInput,
  DashboardAlumno,
  DashboardGlobal,
  DashboardTutor,
  EncuestaInfo,
  EventoInfo,
  FiltrosExportacionCalificaciones,
  HistorialAccesoLogInfo,
  HistorialAlumnoInfo,
  HorasExtracurriculares,
  IndicadoresSocioeconomicos,
  LoginInput,
  LoginResponse,
  MateriaInfo,
  OcurrenciaEvento,
  PaginatedResponse,
  PeriodoAcademicoInfo,
  RefreshResponse,
  ReporteCalificaciones,
  RespuestaDetalle,
  ResultadoImportacion,
  ResultadoImportacionCalificaciones,
  ResultadosEncuesta,
  SesionTutoriaInfo,
  SesionesPorTutor,
  TopesHoras,
  UsuarioAdmin,
} from '@sistema-tutorias/shared';

import { useAuthStore } from '../store/auth';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiFetchOptions extends RequestInit {
  _retry?: boolean;
  _noAuthRetry?: boolean;
}

async function readError(res: Response): Promise<string> {
  let message = `Error ${res.status}`;
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error) {
      message = data.error;
    }
  } catch {
    // Sin cuerpo JSON
  }
  return message;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {};
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.headers) {
    Object.assign(headers, options.headers as Record<string, string>);
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  // Refresco automático y transparente ante 401 (excepto en login/logout/refresh).
  if (res.status === 401 && !options._retry && !options._noAuthRetry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, _retry: true });
    }
    useAuthStore.getState().clear();
    throw new ApiError(401, 'Sesión expirada. Inicia sesión de nuevo.');
  }

  if (!res.ok) {
    throw new ApiError(res.status, await readError(res));
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
    if (!res.ok) {
      return false;
    }
    const data = (await res.json()) as RefreshResponse;
    useAuthStore.getState().setToken(data.accessToken);
    return true;
  } catch {
    return false;
  }
}

/** Descarga binaria (xlsx) con el token de sesión. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, await readError(res));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------- Auth ----------

export function apiLogin(input: LoginInput): Promise<LoginResponse> {
  return apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
    _noAuthRetry: true,
  });
}

export function apiLogout(): Promise<void> {
  return apiFetch<void>('/auth/logout', { method: 'POST', _noAuthRetry: true });
}

export function apiMe(): Promise<AuthMeResponse> {
  return apiFetch<AuthMeResponse>('/auth/me');
}

export function apiChangePassword(body: ChangePasswordInput): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

// ---------- Carreras ----------

export function apiListCarreras(): Promise<CarreraInfo[]> {
  return apiFetch<CarreraInfo[]>('/carreras');
}

export function apiCrearCarrera(body: { nombre: string; facultad: string }): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>('/carreras', { method: 'POST', body: JSON.stringify(body) });
}

export function apiEditarCarrera(
  id: string,
  body: { nombre?: string; facultad?: string },
): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>(`/carreras/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiDesactivarCarrera(id: string): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>(`/carreras/${id}/desactivar`, { method: 'POST' });
}

export function apiReactivarCarrera(id: string): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>(`/carreras/${id}/reactivar`, { method: 'POST' });
}

export function apiAsignarCoordinador(id: string, userId: string): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>(`/carreras/${id}/coordinador`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function apiRemoverCoordinador(id: string): Promise<CarreraInfo> {
  return apiFetch<CarreraInfo>(`/carreras/${id}/coordinador`, { method: 'DELETE' });
}

// ---------- Usuarios ----------

export interface ListaUsuariosParams {
  page?: number;
  pageSize?: number;
  carrera?: string;
  rol?: string;
  estado?: 'activo' | 'inactivo';
  q?: string;
}

export function apiListUsuarios(
  params: ListaUsuariosParams = {},
): Promise<PaginatedResponse<UsuarioAdmin>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.carrera) qs.set('carrera', params.carrera);
  if (params.rol) qs.set('rol', params.rol);
  if (params.estado) qs.set('estado', params.estado);
  if (params.q) qs.set('q', params.q);
  const q = qs.toString();
  return apiFetch<PaginatedResponse<UsuarioAdmin>>(`/usuarios${q ? `?${q}` : ''}`);
}

export function apiCrearUsuario(
  body: Record<string, unknown>,
): Promise<{ usuario: UsuarioAdmin; contrasenaTemporal: string }> {
  return apiFetch<{ usuario: UsuarioAdmin; contrasenaTemporal: string }>('/usuarios', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiEditarUsuario(id: string, body: Record<string, unknown>): Promise<UsuarioAdmin> {
  return apiFetch<UsuarioAdmin>(`/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiRestablecerPassword(
  id: string,
): Promise<{ email: string; contrasenaTemporal: string }> {
  return apiFetch<{ email: string; contrasenaTemporal: string }>(
    `/usuarios/${id}/restablecer-password`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
  );
}

// ---------- Alumnos ----------

export interface ListaAlumnosParams {
  page?: number;
  pageSize?: number;
  carrera?: string;
  semestre?: number;
  estado?: string;
  q?: string;
}

export function apiListAlumnos(
  params: ListaAlumnosParams = {},
): Promise<PaginatedResponse<AlumnoDetail>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.carrera) qs.set('carrera', params.carrera);
  if (params.semestre) qs.set('semestre', String(params.semestre));
  if (params.estado) qs.set('estado', params.estado);
  if (params.q) qs.set('q', params.q);
  const q = qs.toString();
  return apiFetch<PaginatedResponse<AlumnoDetail>>(`/alumnos${q ? `?${q}` : ''}`);
}

export function apiDetalleAlumno(id: string): Promise<AlumnoDetail> {
  return apiFetch<AlumnoDetail>(`/alumnos/${id}`);
}

export function apiEditarAlumno(id: string, body: Record<string, unknown>): Promise<AlumnoDetail> {
  return apiFetch<AlumnoDetail>(`/alumnos/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiAsignarTutor(id: string, tutorUserId: string): Promise<AlumnoDetail> {
  return apiFetch<AlumnoDetail>(`/alumnos/${id}/asignar-tutor`, {
    method: 'POST',
    body: JSON.stringify({ tutorUserId }),
  });
}

export function apiImportarAlumnos(
  file: File,
): Promise<{ resumen: ResultadoImportacion; resultadoId: string }> {
  const token = useAuthStore.getState().accessToken;
  const form = new FormData();
  form.append('archivo', file);
  return fetch(`${API_URL}/alumnos/importar`, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  }).then(async (res) => {
    if (!res.ok) {
      throw new ApiError(res.status, await readError(res));
    }
    return (await res.json()) as { resumen: ResultadoImportacion; resultadoId: string };
  });
}

export function apiDescargarPlantilla(): Promise<void> {
  return apiDownload('/alumnos/plantilla-importacion', 'plantilla-importacion-alumnos.xlsx');
}

export function apiDescargarResultado(resultadoId: string): Promise<void> {
  return apiDownload(`/alumnos/importacion/resultado/${resultadoId}`, 'resultado-importacion.xlsx');
}

export function apiExportarAlumnos(params: {
  carrera?: string;
  semestre?: number;
  estado?: string;
}): Promise<void> {
  const qs = new URLSearchParams();
  if (params.carrera) qs.set('carrera', params.carrera);
  if (params.semestre) qs.set('semestre', String(params.semestre));
  if (params.estado) qs.set('estado', params.estado);
  const q = qs.toString();
  return apiDownload(`/alumnos/exportar${q ? `?${q}` : ''}`, 'alumnos.xlsx');
}

// ---------- Periodos ----------

export function apiListPeriodos(): Promise<PeriodoAcademicoInfo[]> {
  return apiFetch<PeriodoAcademicoInfo[]>('/periodos');
}

export function apiCrearPeriodo(body: {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
}): Promise<PeriodoAcademicoInfo> {
  return apiFetch<PeriodoAcademicoInfo>('/periodos', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiEditarPeriodo(
  id: string,
  body: Record<string, unknown>,
): Promise<PeriodoAcademicoInfo> {
  return apiFetch<PeriodoAcademicoInfo>(`/periodos/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiActivarPeriodo(
  id: string,
): Promise<{ actualizados: number; periodo: PeriodoAcademicoInfo }> {
  return apiFetch<{ actualizados: number; periodo: PeriodoAcademicoInfo }>(
    `/periodos/${id}/activar`,
    {
      method: 'POST',
    },
  );
}

// ---------- Sesiones de tutoría ----------

export interface ListaSesionesParams {
  page?: number;
  pageSize?: number;
  alumnoId?: string;
  tutorId?: string;
  carrera?: string;
}

export function apiListSesiones(
  params: ListaSesionesParams = {},
): Promise<PaginatedResponse<SesionTutoriaInfo>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.alumnoId) qs.set('alumnoId', params.alumnoId);
  if (params.tutorId) qs.set('tutorId', params.tutorId);
  if (params.carrera) qs.set('carrera', params.carrera);
  const q = qs.toString();
  return apiFetch<PaginatedResponse<SesionTutoriaInfo>>(`/sesiones${q ? `?${q}` : ''}`);
}

export function apiCrearSesion(body: Record<string, unknown>): Promise<SesionTutoriaInfo> {
  return apiFetch<SesionTutoriaInfo>('/sesiones', { method: 'POST', body: JSON.stringify(body) });
}

export function apiEditarSesion(
  id: string,
  body: Record<string, unknown>,
): Promise<SesionTutoriaInfo> {
  return apiFetch<SesionTutoriaInfo>(`/sesiones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiEliminarSesion(id: string): Promise<void> {
  return apiFetch<void>(`/sesiones/${id}`, { method: 'DELETE' });
}

export function apiHistorialSesiones(
  alumnoId: string,
): Promise<PaginatedResponse<SesionTutoriaInfo>> {
  return apiFetch<PaginatedResponse<SesionTutoriaInfo>>(
    `/alumnos/${alumnoId}/sesiones?pageSize=100`,
  );
}

export function apiSinSesion(dias: number): Promise<AlumnoSinSesionInfo[]> {
  return apiFetch<AlumnoSinSesionInfo[]>(`/alumnos/sin-sesion?dias=${dias}`);
}

export function apiResumenPorTutor(): Promise<SesionesPorTutor[]> {
  return apiFetch<SesionesPorTutor[]>('/sesiones/resumen-por-tutor');
}

// ---------- Historial del alumno ----------

export function apiListHistorial(
  alumnoId: string,
  tipo: string,
): Promise<PaginatedResponse<HistorialAlumnoInfo>> {
  return apiFetch<PaginatedResponse<HistorialAlumnoInfo>>(
    `/alumnos/${alumnoId}/historial?tipo=${tipo}&pageSize=100`,
  );
}

export function apiCrearHistorial(body: Record<string, unknown>): Promise<HistorialAlumnoInfo> {
  return apiFetch<HistorialAlumnoInfo>('/historial', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiEditarHistorial(
  id: string,
  body: Record<string, unknown>,
): Promise<HistorialAlumnoInfo> {
  return apiFetch<HistorialAlumnoInfo>(`/historial/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiEliminarHistorial(id: string): Promise<void> {
  return apiFetch<void>(`/historial/${id}`, { method: 'DELETE' });
}

export function apiAuditoriaHistorial(alumnoId: string): Promise<HistorialAccesoLogInfo[]> {
  return apiFetch<HistorialAccesoLogInfo[]>(`/alumnos/${alumnoId}/historial/auditoria`);
}

// ---------- Eventos, asistencia y horas ----------

export interface ListaEventosParams {
  page?: number;
  pageSize?: number;
  tipo?: string;
  carrera?: string;
  activo?: 'true' | 'false';
}

export function apiListEventos(
  params: ListaEventosParams = {},
): Promise<PaginatedResponse<EventoInfo>> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.tipo) qs.set('tipo', params.tipo);
  if (params.carrera) qs.set('carrera', params.carrera);
  if (params.activo) qs.set('activo', params.activo);
  const q = qs.toString();
  return apiFetch<PaginatedResponse<EventoInfo>>(`/eventos${q ? `?${q}` : ''}`);
}

export function apiCrearEvento(body: Record<string, unknown>): Promise<EventoInfo> {
  return apiFetch<EventoInfo>('/eventos', { method: 'POST', body: JSON.stringify(body) });
}

export function apiEditarEvento(id: string, body: Record<string, unknown>): Promise<EventoInfo> {
  return apiFetch<EventoInfo>(`/eventos/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiDesactivarEvento(id: string): Promise<EventoInfo> {
  return apiFetch<EventoInfo>(`/eventos/${id}/desactivar`, { method: 'POST' });
}

export function apiOcurrenciasEvento(
  id: string,
  params: { desde?: string; hasta?: string } = {},
): Promise<OcurrenciaEvento[]> {
  const qs = new URLSearchParams();
  if (params.desde) qs.set('desde', params.desde);
  if (params.hasta) qs.set('hasta', params.hasta);
  const q = qs.toString();
  return apiFetch<OcurrenciaEvento[]>(`/eventos/${id}/ocurrencias${q ? `?${q}` : ''}`);
}

export function apiRegistrarAsistencia(
  eventoId: string,
  body: { qrUuid: string; syncUuid: string; fechaHoraLocal: string },
): Promise<AsistenciaResultado> {
  return apiFetch<AsistenciaResultado>(`/eventos/${eventoId}/asistencias`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiHorasExtracurriculares(alumnoId: string): Promise<HorasExtracurriculares> {
  return apiFetch<HorasExtracurriculares>(`/alumnos/${alumnoId}/horas-extracurriculares`);
}

export async function apiQrPng(alumnoId: string): Promise<string> {
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${API_URL}/eventos/qr/${alumnoId}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, await readError(res));
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function apiGetTopesHoras(): Promise<TopesHoras> {
  return apiFetch<TopesHoras>('/configuracion/topes-horas');
}

export function apiPutTopesHoras(topes: TopesHoras): Promise<TopesHoras> {
  return apiFetch<TopesHoras>('/configuracion/topes-horas', {
    method: 'PUT',
    body: JSON.stringify(topes),
  });
}

// ---------- Encuestas ----------

export function apiListEncuestas(): Promise<EncuestaInfo[]> {
  return apiFetch<EncuestaInfo[]>('/encuestas');
}

export function apiListEncuestasVisibles(): Promise<EncuestaInfo[]> {
  return apiFetch<EncuestaInfo[]>('/encuestas/resultados');
}

export function apiCrearEncuesta(body: Record<string, unknown>): Promise<EncuestaInfo> {
  return apiFetch<EncuestaInfo>('/encuestas', { method: 'POST', body: JSON.stringify(body) });
}

export function apiEditarEncuesta(
  id: string,
  body: Record<string, unknown>,
): Promise<EncuestaInfo> {
  return apiFetch<EncuestaInfo>(`/encuestas/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiDesactivarEncuesta(id: string): Promise<EncuestaInfo> {
  return apiFetch<EncuestaInfo>(`/encuestas/${id}/desactivar`, { method: 'POST' });
}

export function apiResultadosEncuesta(id: string): Promise<ResultadosEncuesta> {
  return apiFetch<ResultadosEncuesta>(`/encuestas/${id}/resultados`);
}

export function apiResultadosDetalle(id: string): Promise<RespuestaDetalle[]> {
  return apiFetch<RespuestaDetalle[]>(`/encuestas/${id}/resultados/detalle`);
}

export function apiEncuestasActivas(): Promise<EncuestaInfo[]> {
  return apiFetch<EncuestaInfo[]>('/encuestas/activas');
}

export function apiResponderEncuesta(
  id: string,
  respuestas: Record<string, unknown>,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/encuestas/${id}/respuestas`, {
    method: 'POST',
    body: JSON.stringify({ respuestas }),
  });
}

export function apiIndicadores(): Promise<IndicadoresSocioeconomicos> {
  return apiFetch<IndicadoresSocioeconomicos>('/indicadores/socioeconomicos');
}

// ---------- Dashboards y reportes ----------

export function apiDashboardGlobal(carreraId?: string): Promise<DashboardGlobal> {
  return apiFetch<DashboardGlobal>(
    `/dashboard/global${carreraId ? `?carreraId=${carreraId}` : ''}`,
  );
}

export function apiDashboardTutor(): Promise<DashboardTutor> {
  return apiFetch<DashboardTutor>('/dashboard/tutor');
}

export function apiDashboardAlumno(): Promise<DashboardAlumno> {
  return apiFetch<DashboardAlumno>('/dashboard/alumno');
}

export function apiExportReporte(path: string, filename: string): Promise<void> {
  return apiDownload(path, filename);
}

// ---------- Materias ----------

export function apiListMaterias(
  carreraId: string,
  params: { q?: string; activa?: 'true' | 'false' } = {},
): Promise<MateriaInfo[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.activa) qs.set('activa', params.activa);
  const q = qs.toString();
  return apiFetch<MateriaInfo[]>(`/carreras/${carreraId}/materias${q ? `?${q}` : ''}`);
}

export function apiCrearMateria(
  carreraId: string,
  body: { nombre: string; nombreMaestroEncargado?: string | null },
): Promise<MateriaInfo> {
  return apiFetch<MateriaInfo>(`/carreras/${carreraId}/materias`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiEditarMateria(
  carreraId: string,
  materiaId: string,
  body: { nombre?: string; nombreMaestroEncargado?: string | null; activa?: boolean },
): Promise<MateriaInfo> {
  return apiFetch<MateriaInfo>(`/carreras/${carreraId}/materias/${materiaId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiEliminarMateria(carreraId: string, materiaId: string): Promise<void> {
  return apiFetch<void>(`/carreras/${carreraId}/materias/${materiaId}`, { method: 'DELETE' });
}

// ---------- Calificaciones ----------

export function apiHistorialCalificaciones(
  alumnoId: string,
): Promise<PaginatedResponse<CalificacionInfo>> {
  return apiFetch<PaginatedResponse<CalificacionInfo>>(
    `/alumnos/${alumnoId}/calificaciones?pageSize=200`,
  );
}

export function apiUpsertCalificacion(
  alumnoId: string,
  body: { materiaId: string; periodoAcademicoId: string; valor: number; fecha?: string },
): Promise<CalificacionInfo> {
  return apiFetch<CalificacionInfo>(`/alumnos/${alumnoId}/calificaciones`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function apiEditarCalificacion(
  alumnoId: string,
  calificacionId: string,
  body: { materiaId?: string; periodoAcademicoId?: string; valor?: number; fecha?: string },
): Promise<CalificacionInfo> {
  return apiFetch<CalificacionInfo>(`/alumnos/${alumnoId}/calificaciones/${calificacionId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function apiReporteCalificaciones(alumnoId: string): Promise<ReporteCalificaciones> {
  return apiFetch<ReporteCalificaciones>(`/alumnos/${alumnoId}/reporte-calificaciones`);
}

export function apiDescargarPlantillaCalificaciones(): Promise<void> {
  return apiDownload(
    '/alumnos/plantilla-importacion-calificaciones',
    'plantilla-importacion-calificaciones.xlsx',
  );
}

export function apiImportarCalificaciones(file: File): Promise<ResultadoImportacionCalificaciones> {
  const token = useAuthStore.getState().accessToken;
  const form = new FormData();
  form.append('archivo', file);
  return fetch(`${API_URL}/calificaciones/importar`, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  }).then(async (res) => {
    if (!res.ok) {
      throw new ApiError(res.status, await readError(res));
    }
    return (await res.json()) as ResultadoImportacionCalificaciones;
  });
}

export function apiExportarCalificaciones(
  filtros: FiltrosExportacionCalificaciones,
): Promise<void> {
  const qs = new URLSearchParams();
  if (filtros.carrera) qs.set('carrera', filtros.carrera);
  if (filtros.materia) qs.set('materia', filtros.materia);
  if (filtros.periodoAcademico) qs.set('periodoAcademico', filtros.periodoAcademico);
  if (filtros.matricula) qs.set('matricula', filtros.matricula);
  if (filtros.alumno) qs.set('alumno', filtros.alumno);
  const q = qs.toString();
  return apiDownload(`/calificaciones/exportar${q ? `?${q}` : ''}`, 'calificaciones.xlsx');
}
