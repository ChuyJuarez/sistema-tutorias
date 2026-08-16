import Constants from 'expo-constants';

import type { AlumnoRosterItem, EventoInfo } from '@sistema-tutorias/shared';

import { useAuthStore } from './auth';
import type { ResultadoItem } from './sync';

export const API_URL = Constants.expoConfig?.extra?.apiUrl ?? 'http://localhost:3000';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function leerError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? `Error ${res.status}`;
  } catch {
    return `Error ${res.status}`;
  }
}

async function refrescarSesion(): Promise<boolean> {
  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) {
    return false;
  }
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      return false;
    }
    const data = (await res.json()) as { accessToken: string; refreshToken: string };
    await useAuthStore.getState().setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

interface PeticionOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  auth?: boolean;
}

export async function peticion(path: string, options: PeticionOptions = {}): Promise<Response> {
  const { accessToken } = useAuthStore.getState();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.auth !== false && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401 && options.auth !== false) {
    const ok = await refrescarSesion();
    if (ok) {
      return peticion(path, options);
    }
    await useAuthStore.getState().cerrarSesion();
    throw new ApiError(401, 'Sesión expirada. Vuelve a iniciar sesión.');
  }

  if (!res.ok) {
    throw new ApiError(res.status, await leerError(res));
  }
  return res;
}

export interface ResultadoLogin {
  ok: boolean;
  motivo?: string;
}

export async function apiLogin(
  email: string,
  password: string,
  opciones?: { permisoRequerido?: string },
): Promise<ResultadoLogin> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new ApiError(res.status, await leerError(res));
  }
  const data = (await res.json()) as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string; nombre: string; apellidos: string; permisos: string[] };
  };

  if (opciones?.permisoRequerido && !data.user.permisos.includes(opciones.permisoRequerido)) {
    return {
      ok: false,
      motivo: 'Tu cuenta no tiene permiso para tomar asistencia. Contacta al administrador.',
    };
  }

  await useAuthStore.getState().setSesion({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    user: {
      id: data.user.id,
      email: data.user.email,
      nombre: data.user.nombre,
      apellidos: data.user.apellidos,
      permisos: data.user.permisos,
    },
  });
  return { ok: true };
}

/** Cierra la sesión: revoca el refresh token en el servidor (mejor esfuerzo) y limpia lo local. */
export async function apiLogoutMovil(): Promise<void> {
  const { refreshToken } = useAuthStore.getState();
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    // Sin red: la sesión local se limpia igual en el siguiente paso.
  }
  await useAuthStore.getState().cerrarSesion();
}

export async function apiFetchEventos(): Promise<EventoInfo[]> {
  const res = await peticion('/eventos?activo=true&pageSize=100');
  const data = (await res.json()) as { items: EventoInfo[] };
  return data.items;
}

export async function apiFetchRoster(eventoId: string): Promise<AlumnoRosterItem[]> {
  const res = await peticion(`/eventos/${eventoId}/alumnos`);
  return (await res.json()) as AlumnoRosterItem[];
}

export async function apiSincronizarBatch(
  eventoId: string,
  items: Array<{ qrUuid: string; syncUuid: string; fechaHoraLocal: string }>,
): Promise<ResultadoItem[]> {
  const res = await peticion(`/eventos/${eventoId}/asistencias/batch`, {
    method: 'POST',
    body: { asistencias: items },
  });
  return (await res.json()) as ResultadoItem[];
}
