import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { MateriaInfo } from '@sistema-tutorias/shared';

import { apiCrearMateria, apiEditarMateria, apiEliminarMateria, apiListMaterias } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from './ui';

export default function MateriasModal({
  carreraId,
  carreraNombre,
  onClose,
}: {
  carreraId: string;
  carreraNombre: string;
  onClose: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const puedeGestionar = Boolean(user?.permisos.includes('materias.gestionar'));
  const [q, setQ] = useState('');
  const [editando, setEditando] = useState<MateriaInfo | null>(null);
  const [creando, setCreando] = useState(false);
  const [form, setForm] = useState({ nombre: '', nombreMaestroEncargado: '' });
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['materias', carreraId] });

  const { data: materias, isLoading } = useQuery({
    queryKey: ['materias', carreraId, q],
    queryFn: () => apiListMaterias(carreraId, q ? { q } : {}),
  });

  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const crear = useMutation({
    mutationFn: () =>
      apiCrearMateria(carreraId, {
        nombre: form.nombre,
        nombreMaestroEncargado: form.nombreMaestroEncargado || null,
      }),
    onSuccess: () => {
      invalidar();
      setCreando(false);
      setForm({ nombre: '', nombreMaestroEncargado: '' });
    },
    onError,
  });

  const editar = useMutation({
    mutationFn: () =>
      apiEditarMateria(carreraId, editando!.id, {
        nombre: form.nombre,
        nombreMaestroEncargado: form.nombreMaestroEncargado,
      }),
    onSuccess: () => {
      invalidar();
      setEditando(null);
      setForm({ nombre: '', nombreMaestroEncargado: '' });
    },
    onError,
  });

  const eliminar = useMutation({
    mutationFn: (materiaId: string) => apiEliminarMateria(carreraId, materiaId),
    onSuccess: invalidar,
    onError,
  });

  const desactivar = useMutation({
    mutationFn: (m: MateriaInfo) => apiEditarMateria(carreraId, m.id, { activa: !m.activa }),
    onSuccess: invalidar,
    onError,
  });

  const abrirAlta = () => {
    setForm({ nombre: '', nombreMaestroEncargado: '' });
    setCreando(true);
  };

  return (
    <Modal titulo={`Materias de ${carreraNombre}`} onClose={onClose} ancho="max-w-3xl">
      {error && (
        <div className="mb-3">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Buscar por nombre…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {puedeGestionar && (
          <button className={btnPrimario} onClick={abrirAlta}>
            Nueva materia
          </button>
        )}
      </div>

      <div className="mt-4 max-h-[55vh] overflow-y-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Maestro encargado</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={4}>
                  Cargando…
                </td>
              </tr>
            )}
            {materias?.length === 0 && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={4}>
                  Sin materias registradas en esta carrera.
                </td>
              </tr>
            )}
            {materias?.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">{m.nombre}</td>
                <td className="px-4 py-3 text-subtle">{m.nombreMaestroEncargado || '—'}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${m.activa ? 'badge-success' : 'badge-danger'}`}>
                    {m.activa ? 'activa' : 'inactiva'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {puedeGestionar ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                        onClick={() => {
                          setEditando(m);
                          setForm({
                            nombre: m.nombre,
                            nombreMaestroEncargado: m.nombreMaestroEncargado ?? '',
                          });
                        }}
                      >
                        Editar
                      </button>
                      <button
                        className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                        onClick={() => desactivar.mutate(m)}
                      >
                        {m.activa ? 'Desactivar' : 'Reactivar'}
                      </button>
                      <button
                        className="rounded bg-danger px-2 py-1 text-xs text-white hover:bg-danger/90"
                        onClick={() =>
                          window.confirm(`¿Eliminar la materia "${m.nombre}"?`) &&
                          eliminar.mutate(m.id)
                        }
                      >
                        Eliminar
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">solo lectura</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creando || editando) && (
        <form
          className="mt-4 space-y-3 rounded-lg border border-line bg-surface p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            if (form.nombre.trim().length < 3) {
              setError('El nombre de la materia es obligatorio (mínimo 3 caracteres)');
              return;
            }
            if (editando) {
              editar.mutate();
            } else {
              crear.mutate();
            }
          }}
        >
          <h3 className="text-sm font-semibold text-fg">
            {editando ? 'Editar materia' : 'Nueva materia'}
          </h3>
          <Campo label="Nombre">
            <input
              className={inputCls}
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            />
          </Campo>
          <Campo label="Maestro encargado (dato informativo)">
            <input
              className={inputCls}
              value={form.nombreMaestroEncargado}
              placeholder="No crea usuario ni permisos"
              onChange={(e) => setForm({ ...form, nombreMaestroEncargado: e.target.value })}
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
            <button
              type="submit"
              className={btnPrimario}
              disabled={crear.isPending || editar.isPending}
            >
              Guardar
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
