import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { apiDashboardTutor } from '../lib/api';

function fechaBonita(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('es-MX', { dateStyle: 'short' }) : 'Nunca';
}

export default function DashboardTutorPage() {
  const { data } = useQuery({ queryKey: ['dashboard-tutor'], queryFn: apiDashboardTutor });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mi resumen</h1>
        <Link
          to="/tutor/sesiones"
          className="rounded bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
        >
          Ir a mis sesiones
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Alumnos asignados</p>
          <p className="mt-1 text-2xl font-bold">{data?.alumnosCount ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Sesiones registradas</p>
          <p className="mt-1 text-2xl font-bold">{data?.sesionesTotales ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-500">Horas extracurriculares (tutorados)</p>
          <p className="mt-1 text-2xl font-bold">{data?.horasTotales ?? 0}</p>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-slate-400">
            <tr>
              <th className="px-4 py-3">Matrícula</th>
              <th className="px-4 py-3">Alumno</th>
              <th className="px-4 py-3">Semestre</th>
              <th className="px-4 py-3">Última sesión</th>
              <th className="px-4 py-3">Horas</th>
              <th className="px-4 py-3">Seguimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {data?.alumnos.map((a) => (
              <tr key={a.alumnoId}>
                <td className="px-4 py-3 text-slate-400">{a.matricula}</td>
                <td className="px-4 py-3">
                  {a.nombre} {a.apellidos}
                </td>
                <td className="px-4 py-3 text-slate-400">{a.semestre}</td>
                <td className="px-4 py-3 text-slate-400">{fechaBonita(a.ultimaSesion)}</td>
                <td className="px-4 py-3 text-slate-300">{a.horasExtracurriculares}</td>
                <td className="px-4 py-3">
                  {a.alerta ? (
                    <span className="rounded bg-amber-900/50 px-2 py-0.5 text-xs text-amber-200">
                      Sin sesión reciente
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-900/50 px-2 py-0.5 text-xs text-emerald-200">
                      Al día
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {data?.alumnos.length === 0 && (
              <tr>
                <td className="px-4 py-3 text-slate-500" colSpan={6}>
                  No tienes alumnos asignados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
