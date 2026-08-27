import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { apiDashboardAlumno } from '../lib/api';

const ETIQUETA_TIPO: Record<string, string> = {
  deportivo: 'Deportivo',
  academico: 'Académico',
  cultural: 'Cultural',
};

export default function DashboardAlumnoPage() {
  const { data } = useQuery({ queryKey: ['dashboard-alumno'], queryFn: apiDashboardAlumno });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mi resumen</h1>
        <Link
          to="/alumno/encuestas"
          className="rounded bg-elevated px-4 py-2 text-sm text-fg hover:bg-hover"
        >
          Encuestas pendientes
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Horas extracurriculares</p>
          <p className="mt-1 text-2xl font-bold">{data?.horas.total ?? 0}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Sesiones registradas</p>
          <p className="mt-1 text-2xl font-bold">{data?.ultimasSesiones.length ?? 0}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Encuestas pendientes</p>
          <p className="mt-1 text-2xl font-bold">{data?.encuestasPendientes ?? 0}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-fg">Horas por tipo</h2>
          <div className="mt-3 space-y-2 text-sm">
            {data?.horas.porTipo.map((p) => (
              <div key={p.tipo} className="flex justify-between">
                <span className="text-fg">{ETIQUETA_TIPO[p.tipo] ?? p.tipo}</span>
                <span className="text-fg">
                  {p.horasAplicadas} <span className="text-muted">/ {p.horas}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-fg">Últimas sesiones de tutoría</h2>
          <div className="mt-3 space-y-3 text-sm">
            {data?.ultimasSesiones.map((s) => (
              <div key={s.id} className="rounded border border-line bg-bg p-3">
                <p className="text-fg">
                  {new Date(s.fecha).toLocaleString('es-MX', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}{' '}
                  · {s.modalidad}
                </p>
                <p className="mt-1 text-subtle">{s.motivo}</p>
              </div>
            ))}
            {data?.ultimasSesiones.length === 0 && (
              <p className="text-muted">Aún no hay sesiones.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
