import { create } from 'zustand';

interface EstadoApp {
  enLinea: boolean;
  pendientes: number;
  setEnLinea: (enLinea: boolean) => void;
  setPendientes: (pendientes: number) => void;
}

export const useEstadoStore = create<EstadoApp>((set) => ({
  enLinea: true,
  pendientes: 0,
  setEnLinea: (enLinea) => set({ enLinea }),
  setPendientes: (pendientes) => set({ pendientes }),
}));
