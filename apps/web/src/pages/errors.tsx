import type { ReactNode } from 'react';

import { Link } from 'react-router-dom';

export function ForbiddenPage() {
  return (
    <Centered>
      <p className="text-sm font-bold uppercase tracking-wide text-muted">403</p>
      <h1 className="mt-2 text-2xl font-bold">Acceso denegado</h1>
      <p className="mt-2 text-sm text-subtle">No tienes permiso para ver esta sección.</p>
      <Link to="/" className="mt-6 text-sm text-accent hover:text-accent-hover">
        Volver al inicio
      </Link>
    </Centered>
  );
}

export function NotFoundPage() {
  return (
    <Centered>
      <p className="text-sm font-bold uppercase tracking-wide text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold">Página no encontrada</h1>
      <Link to="/" className="mt-6 text-sm text-accent hover:text-accent-hover">
        Volver al inicio
      </Link>
    </Centered>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 text-fg">
      <div className="text-center">{children}</div>
    </main>
  );
}
