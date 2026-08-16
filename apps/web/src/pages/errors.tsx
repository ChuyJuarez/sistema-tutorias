import type { ReactNode } from 'react';

import { Link } from 'react-router-dom';

export function ForbiddenPage() {
  return (
    <Centered>
      <p className="text-sm font-bold uppercase tracking-wide text-slate-500">403</p>
      <h1 className="mt-2 text-2xl font-bold">Acceso denegado</h1>
      <p className="mt-2 text-sm text-slate-400">No tienes permiso para ver esta sección.</p>
      <Link to="/" className="mt-6 text-sm text-emerald-400 hover:text-emerald-300">
        Volver al inicio
      </Link>
    </Centered>
  );
}

export function NotFoundPage() {
  return (
    <Centered>
      <p className="text-sm font-bold uppercase tracking-wide text-slate-500">404</p>
      <h1 className="mt-2 text-2xl font-bold">Página no encontrada</h1>
      <Link to="/" className="mt-6 text-sm text-emerald-400 hover:text-emerald-300">
        Volver al inicio
      </Link>
    </Centered>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <div className="text-center">{children}</div>
    </main>
  );
}
