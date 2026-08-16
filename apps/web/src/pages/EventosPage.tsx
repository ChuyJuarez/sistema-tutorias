import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { TIPOS_EVENTO, type EventoInfo } from '@sistema-tutorias/shared';

import {
  apiCrearEvento,
  apiDesactivarEvento,
  apiEditarEvento,
  apiListCarreras,
  apiListEventos,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from '../components/ui';

const ETIQUETA_TIPO: Record<string, string> = {
  deportivo: 'Deportivo',
  academico: 'Académico',
  cultural: 'Cultural',
};

function fechaLocal(iso: string) {
  return new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

/** Convierte un ISO (UTC) al formato local que espera un input datetime-local. */
function aLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EventosPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const carreraCC = user?.carreraCoordinada?.id ?? null;

  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<EventoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: '',
    tipo: 'academico',
    carreraId: '',
    fechaInicio: '',
    fechaFin: '',
    horasOtorgadas: '1',
  });

  const { data: eventos, isLoading } = useQuery({
    queryKey: ['eventos'],
    queryFn: () => apiListEventos({ pageSize: 100 }),
  });
  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['eventos'] });
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const crear = useMutation({
    mutationFn: () =>
      apiCrearEvento({
        nombre: form.nombre,
        tipo: form.tipo,
        carreraId: carreraCC ? carreraCC : form.carreraId || null,
        fechaInicio: new Date(form.fechaInicio).toISOString(),
        fechaFin: new Date(form.fechaFin).toISOString(),
        horasOtorgadas: Number(form.horasOtorgadas),
      }),
    onSuccess: () => {
      invalidar();
      setCreando(false);
    },
    onError,
  });

  const editar = useMutation({
    mutationFn: () =>
      apiEditarEvento(editando!.id, {
        nombre: form.nombre,
        tipo: form.tipo,
        fechaInicio: new Date(form.fechaInicio).toISOString(),
        fechaFin: new Date(form.fechaFin).toISOString(),
        horasOtorgadas: Number(form.horasOtorgadas),
      }),
    onSuccess: () => {
      invalidar();
      setEditando(null);
    },
    onError,
  });

  const desactivar = useMutation({
    mutationFn: apiDesactivarEvento,
    onSuccess: invalidar,
    onError,
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Eventos</h1>
        <button
          className={btnPrimario}
          onClick={() => {
            setForm({
              nombre: '',
              tipo: 'academico',
              carreraId: '',
              fechaInicio: '',
              fechaFin: '',
              horasOtorgadas: '1',
            });
            setCreando(true);
          }}
        >
          Nuevo evento
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-slate-400">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Carrera</th>
              <th className="px-4 py-3">Inicio</th>
              <th className="px-4 py-3">Fin</th>
              <th className="px-4 py-3">Horas</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-slate-500" colSpan={8}>
                  Cargando…
                </td>
              </tr>
            )}
            {eventos?.items.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3">{e.nombre}</td>
                <td className="px-4 py-3 text-slate-400">{ETIQUETA_TIPO[e.tipo] ?? e.tipo}</td>
                <td className="px-4 py-3 text-slate-400">
                  {e.carrera?.nombre ?? 'Facultad completa'}
                </td>
                <td className="px-4 py-3 text-slate-400">{fechaLocal(e.fechaInicio)}</td>
                <td className="px-4 py-3 text-slate-400">{fechaLocal(e.fechaFin)}</td>
                <td className="px-4 py-3 text-slate-400">{e.horasOtorgadas}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      e.activo ? 'bg-emerald-900/50 text-emerald-300' : 'bg-red-900/50 text-red-300'
                    }`}
                  >
                    {e.activo ? 'activo' : 'inactivo'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-200 hover:bg-slate-700"
                      onClick={() => {
                        setEditando(e);
                        setForm({
                          nombre: e.nombre,
                          tipo: e.tipo,
                          carreraId: e.carreraId ?? '',
                          fechaInicio: aLocalInput(e.fechaInicio),
                          fechaFin: aLocalInput(e.fechaFin),
                          horasOtorgadas: String(e.horasOtorgadas),
                        });
                      }}
                    >
                      Editar
                    </button>
                    {e.activo && (
                      <button
                        className="rounded bg-red-900 px-2 py-1 text-xs text-red-200 hover:bg-red-800"
                        onClick={() =>
                          window.confirm(`¿Desactivar "${e.nombre}"?`) && desactivar.mutate(e.id)
                        }
                      >
                        Desactivar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creando || editando) && (
        <Modal
          titulo={creando ? 'Nuevo evento' : 'Editar evento'}
          onClose={() => {
            setCreando(false);
            setEditando(null);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              const horas = Number(form.horasOtorgadas);
              if (form.nombre.trim().length < 3) {
                setError('El nombre es obligatorio');
                return;
              }
              if (!form.fechaInicio || !form.fechaFin) {
                setError('Las fechas de inicio y fin son obligatorias');
                return;
              }
              if (new Date(form.fechaFin) <= new Date(form.fechaInicio)) {
                setError('La fecha fin debe ser posterior a la fecha de inicio');
                return;
              }
              if (!Number.isFinite(horas) || horas <= 0) {
                setError('Las horas otorgadas deben ser un número mayor a 0');
                return;
              }
              if (editando) editar.mutate();
              else crear.mutate();
            }}
          >
            <Campo label="Nombre">
              <input
                className={inputCls}
                value={form.nombre}
                onChange={(ev) => setForm({ ...form, nombre: ev.target.value })}
              />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Tipo">
                <select
                  className={inputCls}
                  value={form.tipo}
                  onChange={(ev) => setForm({ ...form, tipo: ev.target.value })}
                >
                  {TIPOS_EVENTO.map((t) => (
                    <option key={t} value={t}>
                      {ETIQUETA_TIPO[t]}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Horas otorgadas">
                <input
                  type="number"
                  step="0.5"
                  min={0.1}
                  className={inputCls}
                  value={form.horasOtorgadas}
                  onChange={(ev) => setForm({ ...form, horasOtorgadas: ev.target.value })}
                />
              </Campo>
            </div>
            {!carreraCC && (
              <Campo label="Carrera (vacío = facultad completa)">
                <select
                  className={inputCls}
                  value={form.carreraId}
                  onChange={(ev) => setForm({ ...form, carreraId: ev.target.value })}
                >
                  <option value="">Facultad completa</option>
                  {carreras?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Fecha inicio">
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={form.fechaInicio}
                  onChange={(ev) => setForm({ ...form, fechaInicio: ev.target.value })}
                />
              </Campo>
              <Campo label="Fecha fin">
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={form.fechaFin}
                  onChange={(ev) => setForm({ ...form, fechaFin: ev.target.value })}
                />
              </Campo>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={btnSecundario}
                onClick={() => {
                  setCreando(false);
                  setEditando(null);
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={btnPrimario}
                disabled={crear.isPending || editar.isPending}
              >
                Guardar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
