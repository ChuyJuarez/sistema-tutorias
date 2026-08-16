import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

const ACCESS_KEY = 'auth_access_token';
const REFRESH_KEY = 'auth_refresh_token';
const USER_KEY = 'auth_user';

export interface UsuarioSesion {
  id: string;
  email: string;
  nombre: string;
  apellidos: string;
  permisos: string[];
}

interface SesionData {
  accessToken: string;
  refreshToken: string;
  user: UsuarioSesion;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UsuarioSesion | null;
  cargando: boolean;
  setSesion: (sesion: SesionData) => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
  restaurar: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  cargando: true,

  setSesion: async ({ accessToken, refreshToken, user }) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(user)),
    ]);
    set({ accessToken, refreshToken, user, cargando: false });
  },

  setTokens: async (accessToken, refreshToken) => {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
    set({ accessToken, refreshToken });
  },

  cerrarSesion: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
    set({ accessToken: null, refreshToken: null, user: null, cargando: false });
  },

  restaurar: async () => {
    const [accessToken, refreshToken, rawUser] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    let user: UsuarioSesion | null = null;
    if (rawUser) {
      try {
        user = JSON.parse(rawUser) as UsuarioSesion;
      } catch {
        user = null;
      }
    }
    set({ accessToken, refreshToken, user, cargando: false });
  },
}));
