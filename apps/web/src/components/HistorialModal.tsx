import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { NIVELES_CONFIDENCIALIDAD, TIPOS_HISTORIAL } from '@sistema-tutorias/shared';

import {
  apiAuditoriaHistorial,
  apiCrearHistorial,
  apiEliminarHistorial,
  apiListHistorial,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from './ui';

const ETIQUETA_TIPO: Record<string, string> = {
  academico: 'Académico',
  psicologico: 'Psicológico',
  conducta: 'Conducta',
  otro: 'Otro',
};

export default function HistorialModal({
  alumnoId,
  alumnoNombre,
  onClose,
}: {
  alumnoId: string;
  alumnoNombre: string;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const permisos = user?.permisos ?? [];
  const puedeVerPsicologico = permisos.includes('historial.ver_psicologico');
  const puedeRegistrar = permisos.includes('historial.registrar');
  const puedeAuditar = permisos.includes('historial.auditar');

  const tabs = TIPOS_HISTORIAL.filter((t) => (t === 'psicologico' ? puedeVerPsicologico : true));
  const [tab, setTab] = useState<string>('academico');
  const [verAuditoria, setVerAuditoria] = useState(false);
  const [form, setForm] = useState({ descripcion: '', fecha: '', nivelConfidencialidad: 'normal' });
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['historial'] });

  const { data: historial, isLoading } = useQuery({
    queryKey: ['historial', alumnoId, tab],
    queryFn: () => apiListHistorial(alumnoId, tab),
  });

  const { data: auditoria } = useQuery({
    queryKey: ['historial-auditoria', alumnoId],
    queryFn: () => apiAuditoriaHistorial(alumnoId),
    enabled: verAuditoria && puedeAuditar,
  });

  const crear = useMutation({
    mutationFn: () =>
      apiCrearHistorial({
        alumnoId,
        tipo: tab,
        descripcion: form.descripcion,
        nivelConfidencialidad: form.nivelConfidencialidad,
        ...(form.fecha ? { fecha: new Date(form.fecha).toISOString() } : {}),
      }),
    onSuccess: () => {
      invalidar();
      setForm({ descripcion: '', fecha: '', nivelConfidencialidad: 'normal' });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Error'),
  });

  const eliminar = useMutation({
    mutationFn: apiEliminarHistorial,
    onSuccess: invalidar,
    onError: (e) => setError(e instanceof Error ? e.message : 'Error'),
  });

  return (
    <Modal titulo={`Historial de ${alumnoNombre}`} onClose={onClose} ancho="max-w-3xl">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {tabs.map((t) => (
          <button
            key={t}
            className={`rounded px-3 py-1.5 text-sm ${
              tab === t ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
            onClick={() => setTab(t)}
          >
            {ETIQUETA_TIPO[t]}
          </button>
        ))}
      </div>

      {tab === 'psicologico' && (
        <div className="mt-3">
          <Alerta tipo="ok">
            Acceso a historial psicológico/confidencial. Cada acceso queda registrado en el log de
            auditoría.
          </Alerta>
        </div>
      )}

      {error && (
        <div className="mt-3">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-4 max-h-80 space-y-3 overflow-auto">
        {isLoading && <p className="text-slate-400">Cargando…</p>}
        {historial?.items.length === 0 && (
          <p className="text-slate-500">Sin registros de este tipo.</p>
        )}
        {historial?.items.map((h) => (
          <div key={h.id} className="rounded-lg border border-slate-700 bg-slate-950 p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-200">
                {new Date(h.fecha).toLocaleDateString('es-MX', { dateStyle: 'short' })}
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-xs ${
                    h.nivelConfidencialidad === 'alto'
                      ? 'bg-red-900/50 text-red-200'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {h.nivelConfidencialidad}
                </span>
                {puedeRegistrar && (
                  <button
                    className="rounded bg-red-900/60 px-2 py-0.5 text-xs text-red-100 hover:bg-red-800"
                    onClick={() =>
                      window.confirm('¿Eliminar este registro?') && eliminar.mutate(h.id)
                    }
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-sm text-slate-300">{h.descripcion}</p>
            <p className="mt-1 text-xs text-slate-500">
              Registró: {h.registradoPor?.nombre} {h.registradoPor?.apellidos}
            </p>
          </div>
        ))}
      </div>

      {puedeRegistrar && (
        <form
          className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-900 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (form.descripcion.trim().length < 3) {
              setError('La descripción es obligatoria');
              return;
            }
            setError(null);
            crear.mutate();
          }}
        >
          <h3 className="text-sm font-semibold text-slate-300">
            Nuevo registro ({ETIQUETA_TIPO[tab]})
          </h3>
          <Campo label="Descripción">
            <textarea
              rows={3}
              className={inputCls}
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Fecha">
              <input
                type="date"
                className={inputCls}
                value={form.fecha}
                onChange={(e) => setForm({ ...form, fecha: e.target.value })}
              />
            </Campo>
            <Campo label="Confidencialidad">
              <select
                className={inputCls}
                value={form.nivelConfidencialidad}
                onChange={(e) => setForm({ ...form, nivelConfidencialidad: e.target.value })}
              >
                {NIVELES_CONFIDENCIALIDAD.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <button type="submit" className={btnPrimario} disabled={crear.isPending}>
            Guardar
          </button>
        </form>
      )}

      {puedeAuditar && (
        <div className="mt-4">
          <button className={btnSecundario} onClick={() => setVerAuditoria((v) => !v)}>
            {verAuditoria ? 'Ocultar' : 'Ver'} auditoría de accesos
          </button>
          {verAuditoria && (
            <div className="mt-3 max-h-64 overflow-auto rounded-lg border border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-900 text-left text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2">Usuario</th>
                    <th className="px-3 py-2">Acción</th>
                    <th className="px-3 py-2">Registro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {auditoria?.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 text-slate-400">
                        {new Date(l.fecha).toLocaleString('es-MX', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="px-3 py-2">
                        {l.user?.nombre} {l.user?.apellidos}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            l.accion === 'ver'
                              ? 'bg-sky-900/50 text-sky-200'
                              : l.accion === 'crear'
                                ? 'bg-emerald-900/50 text-emerald-200'
                                : 'bg-amber-900/50 text-amber-200'
                          }`}
                        >
                          {l.accion}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-400">
                        [{l.historial?.tipo}] {l.historial?.descripcion}
                      </td>
                    </tr>
                  ))}
                  {auditoria && auditoria.length === 0 && (
                    <tr>
                      <td className="px-3 py-2 text-slate-500" colSpan={4}>
                        Sin accesos registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
