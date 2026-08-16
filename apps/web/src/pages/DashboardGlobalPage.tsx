import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { apiDashboardGlobal, apiExportReporte, apiListCarreras } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { btnPrimario, btnSecundario, inputCls } from '../components/ui';

function Tarjeta({ etiqueta, valor }: { etiqueta: string; valor: number | string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className="mt-1 text-2xl font-bold text-slate-100">{valor}</p>
    </div>
  );
}

function Barra({ etiqueta, valor, max }: { etiqueta: string; valor: number; max: number }) {
  const pct = max > 0 ? Math.round((valor / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-56 truncate text-xs text-slate-300">{etiqueta}</span>
      <div className="h-4 flex-1 overflow-hidden rounded bg-slate-800">
        <div className="h-4 rounded bg-emerald-600" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-12 text-right text-xs text-slate-400">{valor}</span>
    </div>
  );
}

export default function DashboardGlobalPage() {
  const user = useAuthStore((s) => s.user);
  const esCC = Boolean(user?.carreraCoordinada);
  const [carreraFiltro, setCarreraFiltro] = useState(user?.carreraCoordinada?.id ?? '');

  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });
  const { data } = useQuery({
    queryKey: ['dashboard-global', carreraFiltro],
    queryFn: () => apiDashboardGlobal(esCC ? undefined : carreraFiltro || undefined),
  });

  const exportar = (path: string, nombre: string) =>
    apiExportReporte(path, nombre).catch((e) =>
      alert(e instanceof Error ? e.message : 'Error al exportar'),
    );

  const exportarPdf = () => {
    const id = esCC ? user?.carreraCoordinada?.id : carreraFiltro;
    if (!id) {
      alert('Selecciona una carrera para el reporte PDF');
      return;
    }
    exportar(`/reportes/carrera.pdf?carreraId=${id}`, 'reporte-carrera.pdf');
  };

  const maxAlumnos = Math.max(1, ...(data?.alumnosPorCarrera.map((a) => a.total) ?? [0]));
  const maxEncuestas = Math.max(1, ...(data?.avanceEncuestas.map((e) => e.respondidas) ?? [0]));

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        {!esCC && (
          <select
            className={`${inputCls} max-w-xs`}
            value={carreraFiltro}
            onChange={(e) => setCarreraFiltro(e.target.value)}
          >
            <option value="">Todas las carreras</option>
            {carreras?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
        <Tarjeta etiqueta="Alumnos activos" valor={data?.alumnosActivos ?? 0} />
        <Tarjeta etiqueta="Sesiones de tutoría" valor={data?.sesionesTotales ?? 0} />
        <Tarjeta etiqueta="Registros de asistencia" valor={data?.asistenciasEvento ?? 0} />
        <Tarjeta etiqueta="Horas (brutas)" valor={data?.horasExtracurriculares ?? 0} />
        <Tarjeta etiqueta="Horas (aplicadas)" valor={data?.horasExtracurricularesAplicadas ?? 0} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">Alumnos por carrera</h2>
          <div className="mt-3 space-y-2">
            {data?.alumnosPorCarrera.map((a) => (
              <Barra
                key={a.carreraId}
                etiqueta={a.carreraNombre}
                valor={a.total}
                max={maxAlumnos}
              />
            ))}
            {data?.alumnosPorCarrera.length === 0 && (
              <p className="text-sm text-slate-500">Sin datos.</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">
            Avance de encuestas socioeconómicas
          </h2>
          <div className="mt-3 space-y-2">
            {data?.avanceEncuestas.map((e) => (
              <Barra
                key={e.encuestaId}
                etiqueta={e.titulo}
                valor={e.respondidas}
                max={maxEncuestas}
              />
            ))}
            {data?.avanceEncuestas.length === 0 && (
              <p className="text-sm text-slate-500">Sin encuestas.</p>
            )}
          </div>
        </section>
      </div>

      <section className="mt-8 rounded-lg border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-300">Exportaciones</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            className={btnPrimario}
            onClick={() => exportar('/reportes/asistencias', 'asistencias.xlsx')}
          >
            Asistencias (xlsx)
          </button>
          <button className={btnPrimario} onClick={() => exportar('/reportes/horas', 'horas.xlsx')}>
            Horas (xlsx)
          </button>
          <button
            className={btnPrimario}
            onClick={() => exportar('/reportes/sesiones', 'sesiones.xlsx')}
          >
            Sesiones (xlsx)
          </button>
          <button className={btnSecundario} onClick={exportarPdf}>
            Reporte de carrera (PDF)
          </button>
        </div>
      </section>
    </div>
  );
}
