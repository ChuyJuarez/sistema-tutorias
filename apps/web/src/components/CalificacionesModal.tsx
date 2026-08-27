import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { CalificacionInfo, MateriaInfo, PeriodoAcademicoInfo } from '@sistema-tutorias/shared';

import {
  apiHistorialCalificaciones,
  apiListMaterias,
  apiListPeriodos,
  apiReporteCalificaciones,
  apiUpsertCalificacion,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from './ui';

function redondear(v: number): number {
  return Math.round(v * 100) / 100;
}

export default function CalificacionesModal({
  alumnoId,
  alumnoNombre,
  carreraId,
  onClose,
}: {
  alumnoId: string;
  alumnoNombre: string;
  carreraId: string;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const puedeEditar = Boolean(user?.permisos.includes('calificaciones.editar'));
  const [tab, setTab] = useState<'calificaciones' | 'reporte'>('calificaciones');
  const [editando, setEditando] = useState<CalificacionInfo | null>(null);
  const [form, setForm] = useState({
    materiaId: '',
    periodoAcademicoId: '',
    valor: '',
    fecha: '',
  });
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['calificaciones', alumnoId] });

  const { data: calificaciones, isLoading } = useQuery({
    queryKey: ['calificaciones', alumnoId],
    queryFn: () => apiHistorialCalificaciones(alumnoId),
  });
  const { data: materias } = useQuery({
    queryKey: ['materias', carreraId],
    queryFn: () => apiListMaterias(carreraId),
  });
  const { data: periodos } = useQuery({
    queryKey: ['periodos'],
    queryFn: apiListPeriodos,
  });
  const { data: reporte } = useQuery({
    queryKey: ['calificaciones-reporte', alumnoId],
    queryFn: () => apiReporteCalificaciones(alumnoId),
    enabled: tab === 'reporte',
  });

  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const upsert = useMutation({
    mutationFn: () =>
      apiUpsertCalificacion(alumnoId, {
        materiaId: form.materiaId,
        periodoAcademicoId: form.periodoAcademicoId,
        valor: Number(form.valor),
        ...(form.fecha ? { fecha: new Date(form.fecha).toISOString() } : {}),
      }),
    onSuccess: () => {
      invalidar();
      setEditando(null);
      setForm({ materiaId: '', periodoAcademicoId: '', valor: '', fecha: '' });
    },
    onError,
  });

  const abrirAlta = () => {
    setEditando(null);
    setForm({ materiaId: '', periodoAcademicoId: '', valor: '', fecha: '' });
  };

  const abrirEdicion = (c: CalificacionInfo) => {
    setEditando(c);
    setForm({
      materiaId: c.materiaId,
      periodoAcademicoId: c.periodoAcademicoId,
      valor: String(c.valor),
      fecha: c.fecha.slice(0, 10),
    });
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.materiaId) {
      setError('Selecciona una materia');
      return;
    }
    if (!form.periodoAcademicoId) {
      setError('Selecciona un periodo académico');
      return;
    }
    const valor = Number(form.valor);
    if (form.valor === '' || !Number.isFinite(valor) || valor < 0 || valor > 100) {
      setError('El valor debe ser numérico entre 0 y 100');
      return;
    }
    upsert.mutate();
  };

  return (
    <Modal titulo={`Calificaciones de ${alumnoNombre}`} onClose={onClose} ancho="max-w-4xl">
      <div className="flex flex-wrap gap-2 border-b border-line pb-2">
        {(['calificaciones', 'reporte'] as const).map((t) => (
          <button
            key={t}
            className={`rounded px-3 py-1.5 text-sm ${
              tab === t ? 'bg-hover text-fg' : 'text-fg hover:bg-elevated'
            }`}
            onClick={() => setTab(t)}
          >
            {t === 'calificaciones' ? 'Calificaciones' : 'Reporte'}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      {tab === 'calificaciones' && (
        <>
          <div className="mt-4 max-h-[50vh] overflow-y-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="bg-elevated text-left text-subtle">
                <tr>
                  <th className="px-4 py-3">Materia</th>
                  <th className="px-4 py-3">Periodo</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Fecha</th>
                  {puedeEditar && <th className="px-4 py-3"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {isLoading && (
                  <tr>
                    <td className="px-4 py-3 text-muted" colSpan={5}>
                      Cargando…
                    </td>
                  </tr>
                )}
                {calificaciones?.items.length === 0 && (
                  <tr>
                    <td className="px-4 py-3 text-muted" colSpan={5}>
                      Sin calificaciones registradas.
                    </td>
                  </tr>
                )}
                {calificaciones?.items.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      {c.materiaNombre}
                      {c.materiaMaestroEncargado && (
                        <span className="block text-xs text-muted">
                          {c.materiaMaestroEncargado}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-subtle">{c.periodoAcademicoNombre}</td>
                    <td className="px-4 py-3 font-semibold">{c.valor}</td>
                    <td className="px-4 py-3 text-subtle">
                      {new Date(c.fecha).toLocaleDateString('es-MX', { dateStyle: 'short' })}
                    </td>
                    {puedeEditar && (
                      <td className="px-4 py-3">
                        <button
                          className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                          onClick={() => abrirEdicion(c)}
                        >
                          Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {puedeEditar && (
            <form
              className="mt-4 space-y-3 rounded-lg border border-line bg-surface p-4"
              onSubmit={enviar}
            >
              <h3 className="text-sm font-semibold text-fg">
                {editando
                  ? 'Editar calificación (una por materia y periodo)'
                  : 'Registrar calificación'}
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                <Campo label="Materia">
                  <select
                    className={inputCls}
                    value={form.materiaId}
                    onChange={(e) => setForm({ ...form, materiaId: e.target.value })}
                  >
                    <option value="">Selecciona…</option>
                    {materias
                      ?.filter((m: MateriaInfo) => m.activa)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                  </select>
                </Campo>
                <Campo label="Periodo académico">
                  <select
                    className={inputCls}
                    value={form.periodoAcademicoId}
                    onChange={(e) => setForm({ ...form, periodoAcademicoId: e.target.value })}
                  >
                    <option value="">Selecciona…</option>
                    {periodos?.map((p: PeriodoAcademicoInfo) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo label="Valor (0-100)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    className={inputCls}
                    value={form.valor}
                    onChange={(e) => setForm({ ...form, valor: e.target.value })}
                  />
                </Campo>
                <Campo label="Fecha (opcional)">
                  <input
                    type="date"
                    className={inputCls}
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                  />
                </Campo>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className={btnSecundario} onClick={abrirAlta}>
                  Limpiar
                </button>
                <button type="submit" className={btnPrimario} disabled={upsert.isPending}>
                  {editando ? 'Guardar cambios' : 'Registrar'}
                </button>
              </div>
              {editando && (
                <p className="text-xs text-muted">
                  Al cambiar materia o periodo se reemplaza la calificación existente de esa
                  combinación (no se duplican).
                </p>
              )}
            </form>
          )}
        </>
      )}

      {tab === 'reporte' && (
        <div className="mt-4 space-y-4">
          {!reporte && <p className="text-subtle">Cargando…</p>}
          {reporte && reporte.periodos.length === 0 && (
            <p className="text-muted">Sin calificaciones para mostrar.</p>
          )}
          {reporte && (
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-sm text-subtle">
                Promedio general:{' '}
                <span className="text-lg font-bold text-fg">
                  {reporte.promedioGeneral ?? '—'}
                </span>
              </p>
            </div>
          )}
          {reporte?.periodos.map((p) => (
            <div key={p.periodoAcademicoId} className="rounded-lg border border-line">
              <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2">
                <span className="text-sm font-semibold text-fg">
                  {p.periodoAcademicoNombre}
                </span>
                <span className="text-sm text-subtle">
                  Promedio:{' '}
                  <span className="font-bold text-success">{redondear(p.promedio ?? 0)}</span>
                </span>
              </div>
              <table className="w-full text-sm">
                <thead className="text-left text-subtle">
                  <tr>
                    <th className="px-4 py-2">Materia</th>
                    <th className="px-4 py-2">Maestro encargado</th>
                    <th className="px-4 py-2">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {p.materias.map((m) => (
                    <tr key={m.materiaId}>
                      <td className="px-4 py-2">{m.materiaNombre}</td>
                      <td className="px-4 py-2 text-subtle">{m.maestroEncargado || '—'}</td>
                      <td className="px-4 py-2 font-semibold">{m.valor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
