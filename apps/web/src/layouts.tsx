import { NavLink, Outlet, useNavigate } from 'react-router-dom';

import { APP_NAME, obtenerRolPrincipal } from '@sistema-tutorias/shared';

import { apiLogout } from './lib/api';
import { useAuthStore } from './store/auth';
import ThemeToggle from './components/ThemeToggle';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const ETIQUETAS_ROL: Record<string, string> = {
  admin: 'Administrador',
  coordinador_general: 'Coordinador General de Tutorías',
  coordinador_carrera: 'Coordinador de Carrera',
  tutor: 'Tutor',
  alumno: 'Alumno',
  tomador_asistencia: 'Tomador de Asistencia',
};

export function RoleLayout({ nav }: { nav: NavItem[] }) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const rol = user ? obtenerRolPrincipal(user.roles) : '';
  const etiquetaRol = ETIQUETAS_ROL[rol] ?? rol;

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch {
      // Sin importar el resultado, se limpia la sesión local.
    }
    useAuthStore.getState().clear();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-bg text-fg">
      <aside className="flex w-60 shrink-0 flex-col border-r border-white/10 bg-nav p-5">
        <div className="border-b border-white/10 pb-3">
          <h2 className="text-sm font-bold uppercase leading-tight tracking-wide text-white/90">
            {APP_NAME}
          </h2>
          <p className="mt-1 text-xs text-lavender">{etiquetaRol}</p>
          <div className="mt-3">
            <ThemeToggle />
          </div>
        </div>
        <nav className="mt-4 flex flex-1 flex-col gap-1 text-sm">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded px-3 py-2 ${
                  isActive
                    ? 'bg-nav-active text-white'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/15 pt-4 text-xs text-white/60">
          <p>
            {user?.nombre} {user?.apellidos}
          </p>
          <p>{etiquetaRol}</p>
        </div>
        <button
          onClick={handleLogout}
          className="mt-4 w-full rounded bg-white/10 px-3 py-2 text-xs text-white hover:bg-white/20"
        >
          Cerrar sesión
        </button>
      </aside>
      <main className="min-w-0 flex-1 overflow-auto p-6 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}
