import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ESTADO_PERIODO, type PeriodoAcademicoInfo } from '@sistema-tutorias/shared';

import { apiActivarPeriodo, apiCrearPeriodo, apiListAlumnos, apiListPeriodos } from '../lib/api';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from '../components/ui';

function fechaLocal(iso: string) {
  return new Date(iso).toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const ESTADO_LABEL: Record<string, string> = {
  planeado: 'planeado',
  activo: 'activo',
  cerrado: 'cerrado',
};

export default function PeriodosPage() {
  const queryClient = useQueryClient();
  const [creando, setCreando] = useState(false);
  const [aActivar, setAActivar] = useState<PeriodoAcademicoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: '', fechaInicio: '', fechaFin: '' });

  const { data: periodos } = useQuery({ queryKey: ['periodos'], queryFn: apiListPeriodos });
  const { data: activosInfo } = useQuery({
    queryKey: ['alumnos', { estado: 'activo', pageSize: 1 }],
    queryFn: () => apiListAlumnos({ estado: 'activo', pageSize: 1 }),
  });
  const alumnosActivos = activosInfo?.total ?? 0;

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['periodos'] });
    queryClient.invalidateQueries({ queryKey: ['alumnos'] });
  };
  const onError = (e: unknown) => {
    setExito(null);
    setError(e instanceof Error ? e.message : 'Error');
  };

  const crear = useMutation({
    mutationFn: () =>
      apiCrearPeriodo({
        nombre: form.nombre,
        fechaInicio: form.fechaInicio,
        fechaFin: form.fechaFin,
      }),
    onSuccess: () => {
      invalidar();
      setCreando(false);
      setExito('Periodo creado.');
    },
    onError,
  });
  const activar = useMutation({
    mutationFn: apiActivarPeriodo,
    onSuccess: (res) => {
      invalidar();
      setAActivar(null);
      setExito(`Periodo activado. Semestre actualizado de ${res.actualizados} alumno(s).`);
    },
    onError,
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Periodos académicos</h1>
        <button
          className={btnPrimario}
          onClick={() => {
            setForm({ nombre: '', fechaInicio: '', fechaFin: '' });
            setCreando(true);
          }}
        >
          Nuevo periodo
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}
      {exito && (
        <div className="mt-4">
          <Alerta tipo="ok">{exito}</Alerta>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-slate-400">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Inicio</th>
              <th className="px-4 py-3">Fin</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {periodos?.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">{p.nombre}</td>
                <td className="px-4 py-3 text-slate-400">{fechaLocal(p.fechaInicio)}</td>
                <td className="px-4 py-3 text-slate-400">{fechaLocal(p.fechaFin)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      p.estado === ESTADO_PERIODO.ACTIVO
                        ? 'bg-emerald-900/50 text-emerald-300'
                        : p.estado === ESTADO_PERIODO.CERRADO
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-sky-900/50 text-sky-300'
                    }`}
                  >
                    {ESTADO_LABEL[p.estado]}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {(p.estado === ESTADO_PERIODO.PLANEADO || p.estado === ESTADO_PERIODO.ACTIVO) && (
                    <button
                      className="rounded bg-emerald-800 px-2 py-1 text-xs text-emerald-100 hover:bg-emerald-700"
                      onClick={() => setAActivar(p)}
                    >
                      {p.estado === ESTADO_PERIODO.ACTIVO
                        ? 'Re-ejecutar avance'
                        : 'Activar periodo'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creando && (
        <Modal titulo="Nuevo periodo académico" onClose={() => setCreando(false)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              crear.mutate();
            }}
          >
            <Campo label="Nombre">
              <input
                className={inputCls}
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </Campo>
            <Campo label="Fecha de inicio">
              <input
                type="date"
                className={inputCls}
                value={form.fechaInicio}
                onChange={(e) => setForm({ ...form, fechaInicio: e.target.value })}
              />
            </Campo>
            <Campo label="Fecha de fin">
              <input
                type="date"
                className={inputCls}
                value={form.fechaFin}
                onChange={(e) => setForm({ ...form, fechaFin: e.target.value })}
              />
            </Campo>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecundario} onClick={() => setCreando(false)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimario} disabled={crear.isPending}>
                Crear
              </button>
            </div>
          </form>
        </Modal>
      )}

      {aActivar && (
        <Modal titulo={`Activar ${aActivar.nombre}`} onClose={() => setAActivar(null)}>
          <p className="text-sm text-slate-300">
            Al activar este periodo se cerrará el periodo activo anterior y se incrementará el
            semestre de los <strong>{alumnosActivos}</strong> alumnos en estado activo.
          </p>
          <p className="mt-2 text-sm text-slate-400">¿Deseas continuar?</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={btnSecundario} onClick={() => setAActivar(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className={btnPrimario}
              disabled={activar.isPending}
              onClick={() => activar.mutate(aActivar.id)}
            >
              {activar.isPending ? 'Activando…' : 'Confirmar activación'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
