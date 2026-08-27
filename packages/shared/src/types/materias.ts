export interface MateriaInfo {
  id: string;
  nombre: string;
  carreraId: string;
  nombreMaestroEncargado: string | null;
  activa: boolean;
  createdAt: string;
  carrera?: { id: string; nombre: string } | null;
}
