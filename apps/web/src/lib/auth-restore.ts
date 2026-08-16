import type { RefreshResponse } from '@sistema-tutorias/shared';

import { useAuthStore } from '../store/auth';
import { apiMe, API_URL } from './api';

/**
 * Restaura la sesión al recargar: el access token vive solo en memoria,
 * así que si no hay token se intenta un refresh con la cookie httpOnly.
 */
export async function restoreSession(): Promise<boolean> {
  const { user, accessToken } = useAuthStore.getState();
  if (user) {
    return true;
  }

  if (!accessToken) {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        return false;
      }
      const data = (await res.json()) as RefreshResponse;
      useAuthStore.getState().setToken(data.accessToken);
    } catch {
      return false;
    }
  }

  try {
    const me = await apiMe();
    useAuthStore.getState().setUser(me);
    return true;
  } catch {
    useAuthStore.getState().clear();
    return false;
  }
}
