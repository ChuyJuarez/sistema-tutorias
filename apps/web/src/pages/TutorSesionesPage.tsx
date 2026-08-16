import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { SesionTutoriaInfo } from '@sistema-tutorias/shared';

import { apiCrearSesion, apiHistorialSesiones, apiListAlumnos } from '../lib/api';
import { Alerta, btnPrimario, Modal } from '../components/ui';
import SesionForm from '../components/SesionForm';

function fechaBonita(iso: string) {
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function TutorSesionesPage() {
  const queryClient = useQueryClient();
  const [alumnoId, setAlumnoId] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: alumnos } = useQuery({
    queryKey: ['alumnos', { pageSize: 100 }],
    queryFn: () => apiListAlumnos({ pageSize: 100 }),
  });

  const { data: historial } = useQuery({
    queryKey: ['sesiones', 'historial', alumnoId],
    queryFn: () => apiHistorialSesiones(alumnoId),
    enabled: alumnoId !== '',
  });

  const crear = useMutation({
    mutationFn: apiCrearSesion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sesiones'] });
      setModalAbierto(false);
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Error'),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Mis alumnos y sesiones</h1>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-300">Alumnos asignados</h2>
          <ul className="mt-3 divide-y divide-slate-800">
            {alumnos?.items.map((a) => (
              <li key={a.id}>
                <button
                  className={`w-full px-2 py-2 text-left text-sm hover:bg-slate-800 ${
                    alumnoId === a.id ? 'bg-slate-800 text-white' : 'text-slate-300'
                  }`}
                  onClick={() => setAlumnoId(a.id)}
                >
                  {a.user.nombre} {a.user.apellidos}
                  <span className="block text-xs text-slate-500">Semestre {a.semestre}</span>
                </button>
              </li>
            ))}
            {alumnos && alumnos.items.length === 0 && (
              <li className="py-3 text-sm text-slate-500">No tienes alumnos asignados.</li>
            )}
          </ul>
        </section>

        <section className="lg:col-span-2">
          {alumnoId === '' ? (
            <p className="text-slate-400">Selecciona un alumno para ver su historial.</p>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">Historial de sesiones</h2>
                <button className={btnPrimario} onClick={() => setModalAbierto(true)}>
                  Registrar sesión
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {historial?.items.length === 0 && (
                  <p className="text-sm text-slate-500">Aún no hay sesiones registradas.</p>
                )}
                {historial?.items.map((s) => (
                  <SesionCard key={s.id} sesion={s} />
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {modalAbierto && alumnoId && (
        <Modal titulo="Registrar sesión de tutoría" onClose={() => setModalAbierto(false)}>
          <SesionForm
            alumnoId={alumnoId}
            isSubmitting={crear.isPending}
            onCancel={() => setModalAbierto(false)}
            onSubmit={(values) => crear.mutate(values)}
          />
        </Modal>
      )}
    </div>
  );
}

function SesionCard({ sesion }: { sesion: SesionTutoriaInfo }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-slate-200">{fechaBonita(sesion.fecha)}</span>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
          {sesion.modalidad}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-300">
        <strong>Motivo:</strong> {sesion.motivo}
      </p>
      <p className="mt-1 text-sm text-slate-400">
        <strong>Notas:</strong> {sesion.notas}
      </p>
      <p className="mt-1 text-sm text-slate-400">
        <strong>Plan de seguimiento:</strong> {sesion.planSeguimiento}
      </p>
      {sesion.proximaCitaFecha && (
        <p className="mt-1 text-sm text-emerald-300">
          Próxima cita: {fechaBonita(sesion.proximaCitaFecha)}
        </p>
      )}
    </div>
  );
}
