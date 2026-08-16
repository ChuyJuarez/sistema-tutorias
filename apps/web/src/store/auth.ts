import { create } from 'zustand';

import type { AuthMeResponse } from '@sistema-tutorias/shared';

interface AuthState {
  accessToken: string | null;
  user: AuthMeResponse | null;
  setSession: (accessToken: string, user: AuthMeResponse) => void;
  setToken: (accessToken: string | null) => void;
  setUser: (user: AuthMeResponse | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  setSession: (accessToken, user) => set({ accessToken, user }),
  setToken: (accessToken) => set({ accessToken }),
  setUser: (user) => set({ user }),
  clear: () => set({ accessToken: null, user: null }),
}));
