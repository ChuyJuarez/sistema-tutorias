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
    return <p className="text-slate-400">No tienes un perfil de alumno asociado.</p>;
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">Mis sesiones de tutoría</h1>
      <div className="mt-6 space-y-4">
        {isLoading && <p className="text-slate-400">Cargando…</p>}
        {historial?.items.length === 0 && (
          <p className="text-slate-400">Aún no tienes sesiones registradas.</p>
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
    <div className="rounded-lg border border-slate-700 bg-slate-900 p-4">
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
