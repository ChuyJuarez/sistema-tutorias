import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  DIAS_SEMANA,
  ETIQUETA_DIA,
  TIPOS_EVENTO,
  type DiaSemana,
  type EventoInfo,
  type OcurrenciaEvento,
} from '@sistema-tutorias/shared';

import {
  apiCrearEvento,
  apiDesactivarEvento,
  apiEditarEvento,
  apiListCarreras,
  apiListEventos,
  apiOcurrenciasEvento,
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

const FORM_VACIO = {
  nombre: '',
  tipo: 'academico',
  carreraId: '',
  fechaInicio: '',
  fechaFin: '',
  horasOtorgadas: '1',
  esRecurrente: false,
  diasSemana: [] as DiaSemana[],
};

export default function EventosPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const carreraCC = user?.carreraCoordinada?.id ?? null;

  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<EventoInfo | null>(null);
  const [ocurrenciasDe, setOcurrenciasDe] = useState<EventoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(FORM_VACIO);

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
        esRecurrente: form.esRecurrente,
        diasSemana: form.esRecurrente ? form.diasSemana : [],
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
        esRecurrente: form.esRecurrente,
        diasSemana: form.esRecurrente ? form.diasSemana : [],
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

  const toggleDia = (d: DiaSemana) =>
    setForm((f) => ({
      ...f,
      diasSemana: f.diasSemana.includes(d)
        ? f.diasSemana.filter((x) => x !== d)
        : [...f.diasSemana, d],
    }));

  const abrirNuevo = () => {
    setForm(FORM_VACIO);
    setCreando(true);
  };

  const abrirEdicion = (e: EventoInfo) => {
    setEditando(e);
    setForm({
      nombre: e.nombre,
      tipo: e.tipo,
      carreraId: e.carreraId ?? '',
      fechaInicio: aLocalInput(e.fechaInicio),
      fechaFin: aLocalInput(e.fechaFin),
      horasOtorgadas: String(e.horasOtorgadas),
      esRecurrente: e.esRecurrente,
      diasSemana: e.diasSemana ?? [],
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Eventos</h1>
        <button className={btnPrimario} onClick={abrirNuevo}>
          Nuevo evento
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Carrera</th>
              <th className="px-4 py-3">Inicio</th>
              <th className="px-4 py-3">Fin</th>
              <th className="px-4 py-3">Horas</th>
              <th className="px-4 py-3">Recurrencia</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={9}>
                  Cargando…
                </td>
              </tr>
            )}
            {eventos?.items.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3">{e.nombre}</td>
                <td className="px-4 py-3 text-subtle">{ETIQUETA_TIPO[e.tipo] ?? e.tipo}</td>
                <td className="px-4 py-3 text-subtle">
                  {e.carrera?.nombre ?? 'Facultad completa'}
                </td>
                <td className="px-4 py-3 text-subtle">{fechaLocal(e.fechaInicio)}</td>
                <td className="px-4 py-3 text-subtle">{fechaLocal(e.fechaFin)}</td>
                <td className="px-4 py-3 text-subtle">{e.horasOtorgadas}</td>
                <td className="px-4 py-3">
                  {e.esRecurrente ? (
                    <span className="badge badge-info">
                      {e.diasSemana.map((d) => ETIQUETA_DIA[d]).join(', ')}
                    </span>
                  ) : (
                    <span className="badge badge-neutral">No recurrente</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`badge ${e.activo ? 'badge-success' : 'badge-danger'}`}>
                    {e.activo ? 'activo' : 'inactivo'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => abrirEdicion(e)}
                    >
                      Editar
                    </button>
                    {e.esRecurrente && (
                      <button
                        className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                        onClick={() => setOcurrenciasDe(e)}
                      >
                        Ocurrencias
                      </button>
                    )}
                    {e.activo && (
                      <button
                        className="rounded bg-danger px-2 py-1 text-xs text-white hover:bg-danger/90"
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
              if (!Number.isFinite(horas) || horas < 0.25) {
                setError('Las horas otorgadas deben ser un número mayor a 0');
                return;
              }
              if (form.esRecurrente && form.diasSemana.length === 0) {
                setError('Selecciona al menos un día de la semana para el evento recurrente');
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
                  step="0.25"
                  min={0.25}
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

            <label className="flex cursor-pointer items-center gap-2 text-sm text-fg">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#4a4a8c]"
                checked={form.esRecurrente}
                onChange={(ev) => setForm({ ...form, esRecurrente: ev.target.checked })}
              />
              Evento recurrente (se repite ciertos días de la semana)
            </label>

            {form.esRecurrente && (
              <div className="rounded-lg border border-line bg-bg p-3">
                <p className="mb-2 text-sm text-subtle">
                  Días de la semana en los que se toma asistencia (dentro del rango de fechas):
                </p>
                <div className="flex flex-wrap gap-2">
                  {DIAS_SEMANA.map((d) => {
                    const activo = form.diasSemana.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => toggleDia(d)}
                        className={`rounded px-3 py-1.5 text-sm ${
                          activo
                            ? 'bg-accent text-on-accent'
                            : 'bg-elevated text-fg hover:bg-hover'
                        }`}
                      >
                        {ETIQUETA_DIA[d]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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

      {ocurrenciasDe && (
        <OcurrenciasModal evento={ocurrenciasDe} onClose={() => setOcurrenciasDe(null)} />
      )}
    </div>
  );
}

function OcurrenciasModal({ evento, onClose }: { evento: EventoInfo; onClose: () => void }) {
  const { data: ocurrencias, isLoading } = useQuery({
    queryKey: ['eventos-ocurrencias', evento.id],
    queryFn: () => apiOcurrenciasEvento(evento.id),
  });

  const porDia = DIAS_SEMANA.map((d) => ({
    dia: d,
    fechas: (ocurrencias ?? []).filter((o: OcurrenciaEvento) => o.diaSemana === d),
  }));

  return (
    <Modal titulo={`Ocurrencias de "${evento.nombre}"`} onClose={onClose} ancho="max-w-xl">
      <p className="text-sm text-subtle">
        Días en los que corresponde tomar asistencia dentro del rango:{' '}
        {fechaLocal(evento.fechaInicio)} – {fechaLocal(evento.fechaFin)}
      </p>
      {isLoading && <p className="mt-4 text-subtle">Calculando…</p>}
      {ocurrencias && ocurrencias.length === 0 && (
        <p className="mt-4 text-muted">
          Sin ocurrencias en el rango. Revisa que el rango de fechas y los días seleccionados
          sean válidos.
        </p>
      )}
      <div className="mt-4 max-h-[50vh] space-y-3 overflow-y-auto">
        {porDia.map(
          ({ dia, fechas }) =>
            fechas.length > 0 && (
              <div key={dia} className="rounded-lg border border-line bg-bg p-3">
                <p className="text-sm font-semibold text-fg">{ETIQUETA_DIA[dia]}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {fechas.map((o: OcurrenciaEvento) => (
                    <span
                      key={o.fecha}
                      className="badge badge-neutral"
                    >
                      {new Date(`${o.fecha}T12:00:00`).toLocaleDateString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  ))}
                </div>
              </div>
            ),
        )}
      </div>
    </Modal>
  );
}
