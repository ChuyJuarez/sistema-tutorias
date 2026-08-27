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
          className="rounded bg-elevated px-4 py-2 text-sm text-fg hover:bg-hover"
        >
          Ir a mis sesiones
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Alumnos asignados</p>
          <p className="mt-1 text-2xl font-bold">{data?.alumnosCount ?? 0}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Sesiones registradas</p>
          <p className="mt-1 text-2xl font-bold">{data?.sesionesTotales ?? 0}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs uppercase text-muted">Horas extracurriculares (tutorados)</p>
          <p className="mt-1 text-2xl font-bold">{data?.horasTotales ?? 0}</p>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Matrícula</th>
              <th className="px-4 py-3">Alumno</th>
              <th className="px-4 py-3">Semestre</th>
              <th className="px-4 py-3">Última sesión</th>
              <th className="px-4 py-3">Horas</th>
              <th className="px-4 py-3">Seguimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data?.alumnos.map((a) => (
              <tr key={a.alumnoId}>
                <td className="px-4 py-3 text-subtle">{a.matricula}</td>
                <td className="px-4 py-3">
                  {a.nombre} {a.apellidos}
                </td>
                <td className="px-4 py-3 text-subtle">{a.semestre}</td>
                <td className="px-4 py-3 text-subtle">{fechaBonita(a.ultimaSesion)}</td>
                <td className="px-4 py-3 text-fg">{a.horasExtracurriculares}</td>
                <td className="px-4 py-3">
                  {a.alerta ? (
                    <span className="badge badge-warning">Sin sesión reciente</span>
                  ) : (
                    <span className="badge badge-success">Al día</span>
                  )}
                </td>
              </tr>
            ))}
            {data?.alumnos.length === 0 && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={6}>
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
