import { useQuery } from '@tanstack/react-query';

import { apiResumenPorTutor, apiSinSesion } from '../lib/api';

function fechaBonita(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('es-MX', { dateStyle: 'short' }) : 'Nunca';
}

export default function CoordinadorSesionesPage() {
  const { data: sinSesion } = useQuery({
    queryKey: ['sin-sesion', 30],
    queryFn: () => apiSinSesion(30),
  });
  const { data: resumen } = useQuery({
    queryKey: ['resumen-por-tutor'],
    queryFn: apiResumenPorTutor,
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Seguimiento de tutorías</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">
            Alumnos sin sesión en los últimos 30 días
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-2">Matrícula</th>
                  <th className="py-2">Nombre</th>
                  <th className="py-2">Tutor</th>
                  <th className="py-2">Última sesión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {sinSesion?.map((a) => (
                  <tr key={a.alumnoId}>
                    <td className="py-2 text-slate-400">{a.matricula}</td>
                    <td className="py-2">
                      {a.nombre} {a.apellidos}
                    </td>
                    <td className="py-2 text-slate-400">
                      {a.tutor ? `${a.tutor.nombre} ${a.tutor.apellidos}` : '—'}
                    </td>
                    <td className="py-2 text-slate-400">{fechaBonita(a.ultimaSesionFecha)}</td>
                  </tr>
                ))}
                {sinSesion && sinSesion.length === 0 && (
                  <tr>
                    <td className="py-3 text-slate-500" colSpan={4}>
                      Sin pendientes. ¡Buen trabajo!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">Totales de sesiones por tutor</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-2">Tutor</th>
                  <th className="py-2">Sesiones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {resumen?.map((r) => (
                  <tr key={r.tutorId}>
                    <td className="py-2">{r.tutorNombre}</td>
                    <td className="py-2 text-slate-300">{r.total}</td>
                  </tr>
                ))}
                {resumen && resumen.length === 0 && (
                  <tr>
                    <td className="py-3 text-slate-500" colSpan={2}>
                      No hay sesiones registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
