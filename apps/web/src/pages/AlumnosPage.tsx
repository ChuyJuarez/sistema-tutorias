import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ESTADOS_ALUMNO, type AlumnoDetail } from '@sistema-tutorias/shared';

import {
  apiAsignarTutor,
  apiEditarAlumno,
  apiListAlumnos,
  apiListCarreras,
  apiListUsuarios,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from '../components/ui';
import HistorialModal from '../components/HistorialModal';
import CalificacionesModal from '../components/CalificacionesModal';

export default function AlumnosPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const esCC = Boolean(user?.carreraCoordinada);
  const esAdmin = Boolean(user?.roles.some((r) => r.nombre === 'admin'));
  const carreraCC = user?.carreraCoordinada?.id ?? '';

  const [filtros, setFiltros] = useState({ q: '', carrera: '', semestre: '', estado: '' });
  const [page, setPage] = useState(1);
  const [editando, setEditando] = useState<AlumnoDetail | null>(null);
  const [asignando, setAsignando] = useState<AlumnoDetail | null>(null);
  const [historialDe, setHistorialDe] = useState<AlumnoDetail | null>(null);
  const [calificacionesDe, setCalificacionesDe] = useState<AlumnoDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: '',
    apellidos: '',
    email: '',
    matricula: '',
    carreraId: '',
    estado: 'activo',
    tutorUserId: '',
    semestre: '',
    permitirEdicionManualSemestre: false,
  });

  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });
  const { data: alumnos, isLoading } = useQuery({
    queryKey: ['alumnos', filtros, page],
    queryFn: () =>
      apiListAlumnos({
        page,
        pageSize: 20,
        q: filtros.q || undefined,
        carrera: esCC ? carreraCC : filtros.carrera || undefined,
        semestre: filtros.semestre ? Number(filtros.semestre) : undefined,
        estado: filtros.estado || undefined,
      }),
  });

  const { data: tutores } = useQuery({
    queryKey: ['usuarios', { rol: 'tutor', carrera: form.carreraId }],
    queryFn: () => apiListUsuarios({ rol: 'tutor', carrera: form.carreraId, pageSize: 100 }),
    enabled: (editando !== null || asignando !== null) && form.carreraId !== '',
  });

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['alumnos'] });
    queryClient.invalidateQueries({ queryKey: ['usuarios'] });
  };
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const editar = useMutation({
    mutationFn: () =>
      apiEditarAlumno(editando!.id, {
        nombre: form.nombre,
        apellidos: form.apellidos,
        email: form.email,
        matricula: form.matricula,
        carreraId: esCC ? carreraCC : form.carreraId || undefined,
        estado: form.estado,
        tutorUserId: form.tutorUserId || null,
        semestre: form.semestre ? Number(form.semestre) : undefined,
        permitirEdicionManualSemestre: form.permitirEdicionManualSemestre,
      }),
    onSuccess: () => {
      invalidar();
      setEditando(null);
    },
    onError,
  });

  const asignar = useMutation({
    mutationFn: (v: { id: string; tutorUserId: string }) => apiAsignarTutor(v.id, v.tutorUserId),
    onSuccess: () => {
      invalidar();
      setAsignando(null);
    },
    onError,
  });

  const abrirEdicion = (a: AlumnoDetail) => {
    setEditando(a);
    setForm({
      nombre: a.user.nombre,
      apellidos: a.user.apellidos,
      email: a.user.email,
      matricula: a.matricula,
      carreraId: a.carreraId,
      estado: a.estado,
      tutorUserId: a.tutor?.id ?? '',
      semestre: String(a.semestre),
      permitirEdicionManualSemestre: false,
    });
  };

  const abrirAsignar = (a: AlumnoDetail) => {
    setAsignando(a);
    setForm((f) => ({ ...f, carreraId: a.carreraId, tutorUserId: a.tutor?.id ?? '' }));
  };

  return (
    <div>
      <h1 className="text-2xl font-bold">Alumnos</h1>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <input
          className={inputCls}
          placeholder="Buscar (nombre, matrícula, correo)"
          value={filtros.q}
          onChange={(e) => {
            setFiltros({ ...filtros, q: e.target.value });
            setPage(1);
          }}
        />
        {!esCC && (
          <select
            className={inputCls}
            value={filtros.carrera}
            onChange={(e) => {
              setFiltros({ ...filtros, carrera: e.target.value });
              setPage(1);
            }}
          >
            <option value="">Todas las carreras</option>
            {carreras?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
        <select
          className={inputCls}
          value={filtros.semestre}
          onChange={(e) => {
            setFiltros({ ...filtros, semestre: e.target.value });
            setPage(1);
          }}
        >
          <option value="">Todos los semestres</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          value={filtros.estado}
          onChange={(e) => {
            setFiltros({ ...filtros, estado: e.target.value });
            setPage(1);
          }}
        >
          <option value="">Todos los estados</option>
          {ESTADOS_ALUMNO.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Matrícula</th>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Carrera</th>
              <th className="px-4 py-3">Semestre</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Tutor</th>
              <th className="px-4 py-3">QR</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={8}>
                  Cargando…
                </td>
              </tr>
            )}
            {alumnos?.items.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3">{a.matricula}</td>
                <td className="px-4 py-3">
                  {a.user.nombre} {a.user.apellidos}
                </td>
                <td className="px-4 py-3 text-subtle">{a.carrera.nombre}</td>
                <td className="px-4 py-3 text-subtle">{a.semestre}</td>
                <td className="px-4 py-3">
                  <span
                    className={`badge ${
                      a.estado === 'activo'
                        ? 'badge-success'
                        : a.estado === 'baja'
                          ? 'badge-danger'
                          : 'badge-neutral'
                    }`}
                  >
                    {a.estado}
                  </span>
                </td>
                <td className="px-4 py-3 text-subtle">
                  {a.tutor ? `${a.tutor.nombre} ${a.tutor.apellidos}` : '—'}
                </td>
                <td className="px-4 py-3">
                  <code className="text-xs text-muted">{a.qrUuid.slice(0, 8)}…</code>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => abrirEdicion(a)}
                    >
                      Editar
                    </button>
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => abrirAsignar(a)}
                    >
                      Asignar tutor
                    </button>
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => setHistorialDe(a)}
                    >
                      Historial
                    </button>
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => setCalificacionesDe(a)}
                    >
                      Calificaciones
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {alumnos && (
        <div className="mt-4 flex items-center gap-3 text-sm text-subtle">
          <button
            className={btnSecundario}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Anterior
          </button>
          <span>
            Página {page} de {Math.max(1, Math.ceil(alumnos.total / alumnos.pageSize))} ·{' '}
            {alumnos.total} alumnos
          </span>
          <button
            className={btnSecundario}
            disabled={page * alumnos.pageSize >= alumnos.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente →
          </button>
        </div>
      )}

      {editando && (
        <Modal titulo="Editar alumno" onClose={() => setEditando(null)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              editar.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Nombre">
                <input
                  className={inputCls}
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                />
              </Campo>
              <Campo label="Apellidos">
                <input
                  className={inputCls}
                  value={form.apellidos}
                  onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                />
              </Campo>
            </div>
            <Campo label="Correo">
              <input
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Matrícula">
                <input
                  className={inputCls}
                  value={form.matricula}
                  onChange={(e) => setForm({ ...form, matricula: e.target.value })}
                />
              </Campo>
              <Campo label="Estado">
                <select
                  className={inputCls}
                  value={form.estado}
                  onChange={(e) => setForm({ ...form, estado: e.target.value })}
                >
                  {ESTADOS_ALUMNO.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            {!esCC && (
              <Campo label="Carrera">
                <select
                  className={inputCls}
                  value={form.carreraId}
                  onChange={(e) => setForm({ ...form, carreraId: e.target.value })}
                >
                  {carreras?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            )}
            <Campo label="Tutor asignado">
              <select
                className={inputCls}
                value={form.tutorUserId}
                onChange={(e) => setForm({ ...form, tutorUserId: e.target.value })}
              >
                <option value="">Sin tutor</option>
                {tutores?.items.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} {t.apellidos}
                  </option>
                ))}
              </select>
            </Campo>
            {esAdmin && (
              <div className="rounded border border-line-strong bg-bg p-3">
                <Campo label="Semestre (solo Admin, requiere edición manual explícita)">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className={inputCls}
                    value={form.semestre}
                    onChange={(e) => setForm({ ...form, semestre: e.target.value })}
                  />
                </Campo>
                <label className="mt-2 flex items-center gap-2 text-sm text-fg">
                  <input
                    type="checkbox"
                    checked={form.permitirEdicionManualSemestre}
                    onChange={(e) =>
                      setForm({ ...form, permitirEdicionManualSemestre: e.target.checked })
                    }
                  />
                  Confirmo edición manual del semestre
                </label>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecundario} onClick={() => setEditando(null)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimario} disabled={editar.isPending}>
                Guardar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {asignando && (
        <Modal
          titulo={`Asignar tutor a ${asignando.user.nombre} ${asignando.user.apellidos}`}
          onClose={() => setAsignando(null)}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (form.tutorUserId)
                asignar.mutate({ id: asignando.id, tutorUserId: form.tutorUserId });
            }}
          >
            <Campo label="Tutor (de la misma carrera)">
              <select
                className={inputCls}
                value={form.tutorUserId}
                onChange={(e) => setForm({ ...form, tutorUserId: e.target.value })}
              >
                <option value="">Selecciona…</option>
                {tutores?.items.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} {t.apellidos}
                  </option>
                ))}
              </select>
            </Campo>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecundario} onClick={() => setAsignando(null)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrimario} disabled={asignar.isPending}>
                Asignar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {historialDe && (
        <HistorialModal
          alumnoId={historialDe.id}
          alumnoNombre={`${historialDe.user.nombre} ${historialDe.user.apellidos}`}
          onClose={() => setHistorialDe(null)}
        />
      )}

      {calificacionesDe && (
        <CalificacionesModal
          alumnoId={calificacionesDe.id}
          alumnoNombre={`${calificacionesDe.user.nombre} ${calificacionesDe.user.apellidos}`}
          carreraId={calificacionesDe.carreraId}
          onClose={() => setCalificacionesDe(null)}
        />
      )}
    </div>
  );
}
