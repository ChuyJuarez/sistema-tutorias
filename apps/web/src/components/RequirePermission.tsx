import type { ReactNode } from 'react';

import { Navigate } from 'react-router-dom';

import { ForbiddenPage } from '../pages/errors';
import { useAuthStore } from '../store/auth';

/** Envuelve una ruta y bloquea el acceso si el usuario no tiene el permiso indicado. */
export function RequirePermission({ permiso, children }: { permiso: string; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!user.permisos.includes(permiso)) {
    return <ForbiddenPage />;
  }
  return <>{children}</>;
}
