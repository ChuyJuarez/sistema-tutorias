import type { ReactNode } from 'react';

import { Link, useNavigate } from 'react-router-dom';

import { APP_NAME, obtenerRolPrincipal } from '@sistema-tutorias/shared';

import { apiLogout } from '../lib/api';
import { useAuthStore } from '../store/auth';

const ETIQUETAS_ROL: Record<string, string> = {
  admin: 'Administrador',
  coordinador_general: 'Coordinador General de Tutorías',
  coordinador_carrera: 'Coordinador de Carrera',
  tutor: 'Tutor',
  alumno: 'Alumno',
  tomador_asistencia: 'Tomador de Asistencia',
};

export function DashboardShell({ titulo, children }: { titulo: string; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const rol = user ? obtenerRolPrincipal(user.roles) : '';
  const etiquetaRol = ETIQUETAS_ROL[rol] ?? rol;

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch {
      // Si falla, igual se limpia la sesión local.
    }
    useAuthStore.getState().clear();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-bg text-fg">
      <aside className="w-64 shrink-0 border-r border-line bg-surface p-6">
        <h2 className="text-sm font-bold uppercase tracking-wide text-subtle">
          Sistema de Tutorías
        </h2>
        <p className="mt-1 text-xs text-muted">{APP_NAME}</p>
        <nav className="mt-8 flex flex-col gap-3 text-sm">
          <Link to="/" className="text-fg hover:text-accent">
            Inicio
          </Link>
          <span className="text-xs text-muted">Rol: {etiquetaRol}</span>
        </nav>
        <button
          onClick={handleLogout}
          className="mt-8 rounded bg-elevated px-3 py-2 text-xs text-fg hover:bg-hover"
        >
          Cerrar sesión
        </button>
      </aside>
      <main className="flex-1 p-10">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        {children}
      </main>
    </div>
  );
}
