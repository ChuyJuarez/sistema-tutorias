import { useQuery } from '@tanstack/react-query';

import type { SesionTutoriaInfo } from '@sistema-tutorias/shared';

import { apiHistorialSesiones } from '../lib/api';
import { useAuthStore } from '../store/auth';

function fechaBonita(iso: string) {
  return new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

export default function AlumnoSesionesPage() {
  const alumnoId = useAuthStore((s) => s.user?.alumnoId ?? '');

  const { data: historial, isLoading } = useQuery({
    queryKey: ['sesiones', 'historial', alumnoId],
    queryFn: () => apiHistorialSesiones(alumnoId),
    enabled: alumnoId !== '',
  });

  if (alumnoId === '') {
    return <p className="text-subtle">No tienes un perfil de alumno asociado.</p>;
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">Mis sesiones de tutoría</h1>
      <div className="mt-6 space-y-4">
        {isLoading && <p className="text-subtle">Cargando…</p>}
        {historial?.items.length === 0 && (
          <p className="text-subtle">Aún no tienes sesiones registradas.</p>
        )}
        {historial?.items.map((s) => (
          <SesionCard key={s.id} sesion={s} />
        ))}
      </div>
    </div>
  );
}

function SesionCard({ sesion }: { sesion: SesionTutoriaInfo }) {
  return (
    <div className="rounded-lg border border-line-strong bg-surface p-4">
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
