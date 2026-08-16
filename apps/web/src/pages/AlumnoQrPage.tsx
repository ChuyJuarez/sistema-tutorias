import { useEffect, useState } from 'react';

import { apiQrPng } from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario } from '../components/ui';

export default function AlumnoQrPage() {
  const alumnoId = useAuthStore((s) => s.user?.alumnoId ?? '');
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!alumnoId) return;
    let url: string | null = null;
    apiQrPng(alumnoId)
      .then((u) => {
        url = u;
        setQrUrl(u);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Error'));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [alumnoId]);

  if (alumnoId === '') {
    return <p className="text-slate-400">No tienes un perfil de alumno asociado.</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Mi carnet QR</h1>
      <p className="mt-1 text-sm text-slate-400">
        Muestra este código para registrar tu asistencia a eventos.
      </p>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 inline-block rounded-lg border border-slate-800 bg-white p-4">
        {qrUrl ? (
          <img src={qrUrl} alt="QR del alumno" className="h-72 w-72" />
        ) : (
          <div className="flex h-72 w-72 items-center justify-center text-slate-400">
            Generando…
          </div>
        )}
      </div>

      {qrUrl && (
        <div className="mt-4">
          <a href={qrUrl} download="mi-qr.png" className={btnPrimario}>
            Descargar QR
          </a>
        </div>
      )}
    </div>
  );
}
