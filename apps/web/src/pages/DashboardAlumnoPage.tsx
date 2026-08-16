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
          className="rounded bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
        >
          Encuestas pendientes
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Horas extracurriculares</p>
          <p className="mt-1 text-2xl font-bold">{data?.horas.total ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Sesiones registradas</p>
          <p className="mt-1 text-2xl font-bold">{data?.ultimasSesiones.length ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Encuestas pendientes</p>
          <p className="mt-1 text-2xl font-bold">{data?.encuestasPendientes ?? 0}</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">Horas por tipo</h2>
          <div className="mt-3 space-y-2 text-sm">
            {data?.horas.porTipo.map((p) => (
              <div key={p.tipo} className="flex justify-between">
                <span className="text-slate-300">{ETIQUETA_TIPO[p.tipo] ?? p.tipo}</span>
                <span className="text-slate-100">
                  {p.horasAplicadas} <span className="text-slate-500">/ {p.horas}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">Últimas sesiones de tutoría</h2>
          <div className="mt-3 space-y-3 text-sm">
            {data?.ultimasSesiones.map((s) => (
              <div key={s.id} className="rounded border border-slate-800 bg-slate-950 p-3">
                <p className="text-slate-200">
                  {new Date(s.fecha).toLocaleString('es-MX', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}{' '}
                  · {s.modalidad}
                </p>
                <p className="mt-1 text-slate-400">{s.motivo}</p>
              </div>
            ))}
            {data?.ultimasSesiones.length === 0 && (
              <p className="text-slate-500">Aún no hay sesiones.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
