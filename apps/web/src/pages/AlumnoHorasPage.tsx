import { useQuery } from '@tanstack/react-query';

import { apiHorasExtracurriculares } from '../lib/api';
import { useAuthStore } from '../store/auth';

const ETIQUETA_TIPO: Record<string, string> = {
  deportivo: 'Deportivo',
  academico: 'Académico',
  cultural: 'Cultural',
};

export default function AlumnoHorasPage() {
  const alumnoId = useAuthStore((s) => s.user?.alumnoId ?? '');

  const { data, isLoading } = useQuery({
    queryKey: ['horas', alumnoId],
    queryFn: () => apiHorasExtracurriculares(alumnoId),
    enabled: alumnoId !== '',
  });

  if (alumnoId === '') {
    return <p className="text-subtle">No tienes un perfil de alumno asociado.</p>;
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold">Horas extracurriculares</h1>
      {isLoading && <p className="mt-4 text-subtle">Cargando…</p>}
      <div className="mt-6 overflow-hidden rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Horas acumuladas</th>
              <th className="px-4 py-3">Tope</th>
              <th className="px-4 py-3">Horas aplicadas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data?.porTipo.map((p) => (
              <tr key={p.tipo}>
                <td className="px-4 py-3">{ETIQUETA_TIPO[p.tipo] ?? p.tipo}</td>
                <td className="px-4 py-3 text-fg">{p.horas}</td>
                <td className="px-4 py-3 text-subtle">{p.tope ?? 'Sin tope'}</td>
                <td className="px-4 py-3 text-success">{p.horasAplicadas}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-surface">
            <tr>
              <td className="px-4 py-3 font-semibold">Total aplicado</td>
              <td className="px-4 py-3" colSpan={3}>
                <span className="font-semibold text-success">{data?.total ?? 0}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
