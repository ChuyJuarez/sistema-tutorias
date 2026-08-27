import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { normalizarUrl, resolverUrlBase } from './api-config-core';

/**
 * Clave de SecureStore donde se persiste la URL configurada por el usuario.
 * Es un dato de configuración sensible/operativo (apunta la app a un servidor),
 * por eso se guarda cifrado con expo-secure-store.
 */
const STORAGE_KEY = 'api_config_url';

function extraConfig(): Record<string, unknown> {
  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
  return extra ?? {};
}

/** URL por defecto embebida en el build vía EXPO_PUBLIC_API_URL_DEFAULT (app.config.ts). */
export function urlPorDefecto(): string {
  const v = extraConfig()['apiUrlDefault'];
  return typeof v === 'string' ? v : '';
}

/** Código de desbloqueo compilado vía EXPO_PUBLIC_CONFIG_UNLOCK_CODE (app.config.ts). */
export function codigoConfiguracion(): string {
  const v = extraConfig()['configUnlockCode'];
  return typeof v === 'string' ? v : '';
}

export interface ApiConfigState {
  /** true mientras se restaura la configuración desde SecureStore. */
  cargando: boolean;
  /** false si no hay URL guardada ni por defecto => la app fuerza la configuración. */
  configurado: boolean;
  url: string | null;
  restaurar: () => Promise<void>;
  guardarUrl: (url: string) => Promise<void>;
}

export const useApiConfigStore = create<ApiConfigState>((set) => ({
  cargando: true,
  configurado: false,
  url: null,

  restaurar: async () => {
    let guardada: string | null = null;
    try {
      guardada = await SecureStore.getItemAsync(STORAGE_KEY);
    } catch {
      guardada = null;
    }
    const url = resolverUrlBase(guardada, urlPorDefecto());
    set({ url, configurado: url !== null, cargando: false });
  },

  guardarUrl: async (url) => {
    const normalizada = normalizarUrl(url);
    await SecureStore.setItemAsync(STORAGE_KEY, normalizada);
    set({ url: normalizada, configurado: true });
  },
}));

/**
 * URL base actual del API, leída en cada request (nunca una constante fija).
 * Devuelve null si la app está "sin configurar".
 */
export function obtenerUrlBase(): string | null {
  return useApiConfigStore.getState().url;
}
