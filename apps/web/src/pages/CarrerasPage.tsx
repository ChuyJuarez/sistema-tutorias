import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { CarreraInfo } from '@sistema-tutorias/shared';

import {
  apiAsignarCoordinador,
  apiCrearCarrera,
  apiDesactivarCarrera,
  apiEditarCarrera,
  apiListCarreras,
  apiListUsuarios,
  apiReactivarCarrera,
  apiRemoverCoordinador,
} from '../lib/api';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from '../components/ui';
import MateriasModal from '../components/MateriasModal';

export default function CarrerasPage() {
  const queryClient = useQueryClient();
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<CarreraInfo | null>(null);
  const [coordinadorDe, setCoordinadorDe] = useState<CarreraInfo | null>(null);
  const [materiasDe, setMateriasDe] = useState<CarreraInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: carreras, isLoading } = useQuery({
    queryKey: ['carreras'],
    queryFn: apiListCarreras,
  });
  const { data: coordinadores } = useQuery({
    queryKey: ['usuarios', { rol: 'coordinador_carrera' }],
    queryFn: () => apiListUsuarios({ rol: 'coordinador_carrera', pageSize: 100 }),
    enabled: coordinadorDe !== null,
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['carreras'] });
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const crear = useMutation({ mutationFn: apiCrearCarrera, onSuccess: invalidar, onError });
  const editar = useMutation({
    mutationFn: (v: { id: string; body: { nombre?: string; facultad?: string } }) =>
      apiEditarCarrera(v.id, v.body),
    onSuccess: invalidar,
    onError,
  });
  const desactivar = useMutation({
    mutationFn: apiDesactivarCarrera,
    onSuccess: invalidar,
    onError,
  });
  const reactivar = useMutation({ mutationFn: apiReactivarCarrera, onSuccess: invalidar, onError });
  const asignar = useMutation({
    mutationFn: (v: { id: string; userId: string }) => apiAsignarCoordinador(v.id, v.userId),
    onSuccess: invalidar,
    onError,
  });
  const remover = useMutation({ mutationFn: apiRemoverCoordinador, onSuccess: invalidar, onError });

  const [form, setForm] = useState({ nombre: '', facultad: '' });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Carreras</h1>
        <button
          className={btnPrimario}
          onClick={() => {
            setForm({ nombre: '', facultad: '' });
            setCreando(true);
          }}
        >
          Nueva carrera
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
              <th className="px-4 py-3">Facultad</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Coordinador</th>
              <th className="px-4 py-3">Alumnos</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={6}>
                  Cargando…
                </td>
              </tr>
            )}
            {carreras?.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">{c.nombre}</td>
                <td className="px-4 py-3 text-subtle">{c.facultad}</td>
                <td className="px-4 py-3">
                  <span
                    className={`badge ${c.activa ? 'badge-success' : 'badge-danger'}`}
                  >
                    {c.activa ? 'activa' : 'inactiva'}
                  </span>
                </td>
                <td className="px-4 py-3 text-subtle">
                  {c.coordinador ? `${c.coordinador.nombre} ${c.coordinador.apellidos}` : '—'}
                </td>
                <td className="px-4 py-3 text-subtle">{c._count?.alumnos ?? 0}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => {
                        setEditando(c);
                        setForm({ nombre: c.nombre, facultad: c.facultad });
                      }}
                    >
                      Editar
                    </button>
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => setCoordinadorDe(c)}
                    >
                      Coordinador
                    </button>
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => setMateriasDe(c)}
                    >
                      Materias
                    </button>
                    {c.activa ? (
                      <button
                        className="rounded bg-danger px-2 py-1 text-xs text-white hover:bg-danger/90"
                        onClick={() =>
                          window.confirm(`¿Desactivar la carrera "${c.nombre}"?`) &&
                          desactivar.mutate(c.id)
                        }
                      >
                        Desactivar
                      </button>
                    ) : (
                      <button
                        className="rounded bg-success px-2 py-1 text-xs text-white hover:bg-success/90"
                        onClick={() => reactivar.mutate(c.id)}
                      >
                        Reactivar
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
          titulo={creando ? 'Nueva carrera' : 'Editar carrera'}
          onClose={() => {
            setCreando(false);
            setEditando(null);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const body = { nombre: form.nombre, facultad: form.facultad };
              if (editando) {
                editar.mutate({ id: editando.id, body });
              } else {
                crear.mutate(body);
              }
              setCreando(false);
              setEditando(null);
            }}
          >
            <Campo label="Nombre">
              <input
                className={inputCls}
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </Campo>
            <Campo label="Facultad">
              <input
                className={inputCls}
                value={form.facultad}
                onChange={(e) => setForm({ ...form, facultad: e.target.value })}
              />
            </Campo>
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
              <button type="submit" className={btnPrimario}>
                Guardar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {coordinadorDe && (
        <Modal
          titulo={`Coordinador de ${coordinadorDe.nombre}`}
          onClose={() => setCoordinadorDe(null)}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const userId = (new FormData(e.currentTarget).get('userId') as string) || '';
              if (userId) asignar.mutate({ id: coordinadorDe.id, userId });
              setCoordinadorDe(null);
            }}
          >
            {coordinadorDe.coordinador && (
              <p className="text-sm text-subtle">
                Actual: {coordinadorDe.coordinador.nombre} {coordinadorDe.coordinador.apellidos}.
                Deberás removerlo antes de asignar otro.
              </p>
            )}
            <Campo label="Coordinador de carrera">
              <select name="userId" className={inputCls}>
                <option value="">Selecciona…</option>
                {coordinadores?.items
                  .filter((u) => u.id !== coordinadorDe.coordinador?.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre} {u.apellidos} ({u.email})
                    </option>
                  ))}
              </select>
            </Campo>
            <div className="flex flex-wrap gap-2">
              {coordinadorDe.coordinador && (
                <button
                  type="button"
                  className="rounded bg-danger px-3 py-2 text-sm text-white hover:bg-danger/90"
                  onClick={() => {
                    remover.mutate(coordinadorDe.id);
                    setCoordinadorDe(null);
                  }}
                >
                  Remover coordinador
                </button>
              )}
              <div className="flex-1" />
              <button
                type="button"
                className={btnSecundario}
                onClick={() => setCoordinadorDe(null)}
              >
                Cancelar
              </button>
              <button type="submit" className={btnPrimario}>
                Asignar
              </button>
            </div>
          </form>
        </Modal>
      )}
      {materiasDe && (
        <MateriasModal
          carreraId={materiasDe.id}
          carreraNombre={materiasDe.nombre}
          onClose={() => setMateriasDe(null)}
        />
      )}
    </div>
  );
}
