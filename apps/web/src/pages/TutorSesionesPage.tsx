import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { AlumnoDetail, SesionTutoriaInfo } from '@sistema-tutorias/shared';

import { apiCrearSesion, apiHistorialSesiones, apiListAlumnos } from '../lib/api';
import { Alerta, btnPrimario, Modal } from '../components/ui';
import SesionForm from '../components/SesionForm';
import CalificacionesModal from '../components/CalificacionesModal';
import MateriasModal from '../components/MateriasModal';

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
  const [califDe, setCalifDe] = useState<AlumnoDetail | null>(null);
  const [materiasDe, setMateriasDe] = useState<AlumnoDetail | null>(null);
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
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-fg">Alumnos asignados</h2>
          <ul className="mt-3 divide-y divide-line">
            {alumnos?.items.map((a) => (
              <li key={a.id} className="py-2">
                <button
                  className={`w-full px-2 py-2 text-left text-sm hover:bg-elevated ${
                    alumnoId === a.id ? 'bg-elevated text-fg' : 'text-fg'
                  }`}
                  onClick={() => setAlumnoId(a.id)}
                >
                  {a.user.nombre} {a.user.apellidos}
                  <span className="block text-xs text-muted">
                    Semestre {a.semestre} · {a.carrera.nombre}
                  </span>
                </button>
                <div className="mt-1 flex gap-2 px-2">
                  <button
                    className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                    onClick={() => setCalifDe(a)}
                  >
                    Calificaciones
                  </button>
                  <button
                    className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                    onClick={() => setMateriasDe(a)}
                  >
                    Materias
                  </button>
                </div>
              </li>
            ))}
            {alumnos && alumnos.items.length === 0 && (
              <li className="py-3 text-sm text-muted">No tienes alumnos asignados.</li>
            )}
          </ul>
        </section>

        <section className="lg:col-span-2">
          {alumnoId === '' ? (
            <p className="text-subtle">Selecciona un alumno para ver su historial.</p>
          ) : (
            <div className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-fg">Historial de sesiones</h2>
                <button className={btnPrimario} onClick={() => setModalAbierto(true)}>
                  Registrar sesión
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {historial?.items.length === 0 && (
                  <p className="text-sm text-muted">Aún no hay sesiones registradas.</p>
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

      {califDe && (
        <CalificacionesModal
          alumnoId={califDe.id}
          alumnoNombre={`${califDe.user.nombre} ${califDe.user.apellidos}`}
          carreraId={califDe.carreraId}
          onClose={() => setCalifDe(null)}
        />
      )}

      {materiasDe && (
        <MateriasModal
          carreraId={materiasDe.carreraId}
          carreraNombre={materiasDe.carrera.nombre}
          onClose={() => setMateriasDe(null)}
        />
      )}
    </div>
  );
}

function SesionCard({ sesion }: { sesion: SesionTutoriaInfo }) {
  return (
    <div className="rounded-lg border border-line-strong bg-bg p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-fg">{fechaBonita(sesion.fecha)}</span>
        <span className="rounded bg-elevated px-2 py-0.5 text-xs text-fg">
          {sesion.modalidad}
        </span>
      </div>
      <p className="mt-2 text-sm text-fg">
        <strong>Motivo:</strong> {sesion.motivo}
      </p>
      <p className="mt-1 text-sm text-subtle">
        <strong>Notas:</strong> {sesion.notas}
      </p>
      <p className="mt-1 text-sm text-subtle">
        <strong>Plan de seguimiento:</strong> {sesion.planSeguimiento}
      </p>
      {sesion.proximaCitaFecha && (
        <p className="mt-1 text-sm text-success">
          Próxima cita: {fechaBonita(sesion.proximaCitaFecha)}
        </p>
      )}
    </div>
  );
}
