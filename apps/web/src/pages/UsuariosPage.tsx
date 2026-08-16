import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import type { UsuarioAdmin } from '@sistema-tutorias/shared';

import {
  apiCrearUsuario,
  apiEditarUsuario,
  apiListCarreras,
  apiListUsuarios,
  apiRestablecerPassword,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Campo, inputCls, Modal } from '../components/ui';

const ROLES_TODOS = [
  'admin',
  'coordinador_general',
  'coordinador_carrera',
  'tutor',
  'alumno',
  'tomador_asistencia',
];
const ROLES_CC = ['tutor', 'alumno', 'tomador_asistencia'];

const ETIQUETA_ROL: Record<string, string> = {
  admin: 'Administrador',
  coordinador_general: 'Coordinador General',
  coordinador_carrera: 'Coordinador de Carrera',
  tutor: 'Tutor',
  alumno: 'Alumno',
  tomador_asistencia: 'Tomador de Asistencia',
};

interface FormUsuario {
  email: string;
  nombre: string;
  apellidos: string;
  roles: string[];
  carreraId: string;
  matricula: string;
  semestreInicial: string;
}

const VACIO: FormUsuario = {
  email: '',
  nombre: '',
  apellidos: '',
  roles: [],
  carreraId: '',
  matricula: '',
  semestreInicial: '1',
};

export default function UsuariosPage() {
  const queryClient = useQueryClient();
  const userActual = useAuthStore((s) => s.user);
  const esCC = Boolean(userActual?.carreraCoordinada);
  const carreraCC = userActual?.carreraCoordinada?.id ?? '';

  const [filtros, setFiltros] = useState({ q: '', rol: '', estado: '', carrera: '' });
  const [page, setPage] = useState(1);
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [form, setForm] = useState<FormUsuario>(VACIO);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });
  const { data: usuarios, isLoading } = useQuery({
    queryKey: ['usuarios', filtros, page],
    queryFn: () =>
      apiListUsuarios({
        page,
        pageSize: 20,
        q: filtros.q || undefined,
        rol: filtros.rol || undefined,
        estado: (filtros.estado || undefined) as 'activo' | 'inactivo' | undefined,
        carrera: esCC ? carreraCC : filtros.carrera || undefined,
      }),
  });

  const opcionesRol = esCC ? ROLES_CC : ROLES_TODOS;
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['usuarios'] });
  const onError = (e: unknown) => setError(e instanceof Error ? e.message : 'Error');

  const crear = useMutation({
    mutationFn: () =>
      apiCrearUsuario({
        email: form.email,
        nombre: form.nombre,
        apellidos: form.apellidos,
        roles: form.roles,
        carreraId: esCC ? carreraCC : form.carreraId || undefined,
        matricula: form.matricula || undefined,
        semestreInicial: form.semestreInicial ? Number(form.semestreInicial) : undefined,
      }),
    onSuccess: (res) => {
      invalidar();
      setCreando(false);
      setForm(VACIO);
      setTempPassword({ email: res.usuario.email, password: res.contrasenaTemporal });
    },
    onError,
  });

  const editar = useMutation({
    mutationFn: () =>
      apiEditarUsuario(editando!.id, {
        email: form.email,
        nombre: form.nombre,
        apellidos: form.apellidos,
        roles: form.roles,
        carreraId: esCC ? carreraCC : form.carreraId || null,
      }),
    onSuccess: () => {
      invalidar();
      setEditando(null);
    },
    onError,
  });

  const restablecer = useMutation({
    mutationFn: apiRestablecerPassword,
    onSuccess: (res) => setTempPassword({ email: res.email, password: res.contrasenaTemporal }),
    onError,
  });

  const rolesUsuario = useMemo(
    () => (editando ? editando.roles.map((r) => r.nombre) : []),
    [editando],
  );

  const abrirEdicion = (u: UsuarioAdmin) => {
    setEditando(u);
    setForm({
      email: u.email,
      nombre: u.nombre,
      apellidos: u.apellidos,
      roles: rolesUsuario,
      carreraId: u.carrera?.id ?? '',
      matricula: u.alumno?.matricula ?? '',
      semestreInicial: String(u.alumno?.semestre ?? 1),
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Usuarios</h1>
        <button
          className={btnPrimario}
          onClick={() => {
            setForm(VACIO);
            setCreando(true);
          }}
        >
          Nuevo usuario
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <input
          className={inputCls}
          placeholder="Buscar (nombre, correo, matrícula)"
          value={filtros.q}
          onChange={(e) => {
            setFiltros({ ...filtros, q: e.target.value });
            setPage(1);
          }}
        />
        <select
          className={inputCls}
          value={filtros.rol}
          onChange={(e) => {
            setFiltros({ ...filtros, rol: e.target.value });
            setPage(1);
          }}
        >
          <option value="">Todos los roles</option>
          {opcionesRol.map((r) => (
            <option key={r} value={r}>
              {ETIQUETA_ROL[r]}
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
          <option value="">Activo / inactivo</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>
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
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-left text-slate-400">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Carrera</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-slate-500" colSpan={6}>
                  Cargando…
                </td>
              </tr>
            )}
            {usuarios?.items.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  {u.nombre} {u.apellidos}
                </td>
                <td className="px-4 py-3 text-slate-400">{u.email}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <span
                        key={r.id}
                        className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-300"
                      >
                        {ETIQUETA_ROL[r.nombre] ?? r.nombre}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-400">{u.carrera?.nombre ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      u.activo ? 'bg-emerald-900/50 text-emerald-300' : 'bg-red-900/50 text-red-300'
                    }`}
                  >
                    {u.activo ? 'activo' : 'inactivo'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-200 hover:bg-slate-700"
                      onClick={() => abrirEdicion(u)}
                    >
                      Editar
                    </button>
                    <button
                      className="rounded bg-amber-900 px-2 py-1 text-xs text-amber-100 hover:bg-amber-800"
                      onClick={() => restablecer.mutate(u.id)}
                    >
                      Restablecer contraseña
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {usuarios && (
        <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">
          <button
            className={btnSecundario}
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Anterior
          </button>
          <span>
            Página {page} de {Math.max(1, Math.ceil(usuarios.total / usuarios.pageSize))} ·{' '}
            {usuarios.total} usuarios
          </span>
          <button
            className={btnSecundario}
            disabled={page * usuarios.pageSize >= usuarios.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente →
          </button>
        </div>
      )}

      {(creando || editando) && (
        <Modal
          titulo={creando ? 'Nuevo usuario' : 'Editar usuario'}
          onClose={() => {
            setCreando(false);
            setEditando(null);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (editando) editar.mutate();
              else crear.mutate();
            }}
          >
            <Campo label="Correo electrónico">
              <input
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Campo>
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
            <Campo label="Roles">
              <div className="mt-1 grid grid-cols-2 gap-2">
                {opcionesRol.map((r) => (
                  <label key={r} className="flex items-center gap-2 text-sm text-slate-300">
                    <input
                      type="checkbox"
                      checked={form.roles.includes(r)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          roles: e.target.checked
                            ? [...form.roles, r]
                            : form.roles.filter((x) => x !== r),
                        })
                      }
                    />
                    {ETIQUETA_ROL[r]}
                  </label>
                ))}
              </div>
            </Campo>
            {esCC ? (
              <p className="text-xs text-slate-500">
                Carrera (fija): {userActual?.carreraCoordinada?.nombre}
              </p>
            ) : (
              <Campo label="Carrera (tutor, alumno o coordinador de carrera)">
                <select
                  className={inputCls}
                  value={form.carreraId}
                  onChange={(e) => setForm({ ...form, carreraId: e.target.value })}
                >
                  <option value="">Sin carrera</option>
                  {carreras?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            )}
            {form.roles.includes('alumno') && (
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Matrícula">
                  <input
                    className={inputCls}
                    value={form.matricula}
                    onChange={(e) => setForm({ ...form, matricula: e.target.value })}
                  />
                </Campo>
                <Campo label="Semestre inicial">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className={inputCls}
                    value={form.semestreInicial}
                    onChange={(e) => setForm({ ...form, semestreInicial: e.target.value })}
                  />
                </Campo>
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

      {tempPassword && (
        <Modal titulo="Contraseña temporal generada" onClose={() => setTempPassword(null)}>
          <p className="text-sm text-slate-300">
            El usuario <strong>{tempPassword.email}</strong> deberá cambiarla en su primer inicio de
            sesión.
          </p>
          <div className="mt-4 rounded border border-amber-800 bg-amber-950/40 p-4 text-center">
            <p className="text-xs text-amber-200">Contraseña temporal (se muestra una sola vez)</p>
            <p className="mt-1 break-all font-mono text-lg text-amber-100">
              {tempPassword.password}
            </p>
          </div>
          <div className="mt-4 flex justify-end">
            <button className={btnPrimario} onClick={() => setTempPassword(null)}>
              Copiada / Cerrar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
