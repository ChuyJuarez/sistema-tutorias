import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { apiListEventos, apiRegistrarAsistencia } from '../lib/api';
import { Alerta, btnPrimario, Campo, inputCls } from '../components/ui';
import ThemeToggle from '../components/ThemeToggle';

export default function AsistenciaPage() {
  const [eventoId, setEventoId] = useState('');
  const [qr, setQr] = useState('');
  const [resultado, setResultado] = useState<{ resultado: string; motivo?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const { data: eventos } = useQuery({
    queryKey: ['eventos', { activo: 'true' }],
    queryFn: () => apiListEventos({ activo: 'true', pageSize: 100 }),
  });

  const registrar = async () => {
    if (!eventoId || !qr.trim()) return;
    setProcesando(true);
    setError(null);
    setResultado(null);
    try {
      const res = await apiRegistrarAsistencia(eventoId, {
        qrUuid: qr.trim(),
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: new Date().toISOString(),
      });
      setResultado(res);
      setQr('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="max-w-xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Registro de asistencia</h1>
          <p className="mt-1 text-sm text-subtle">
            Escanea o ingresa manualmente el QR del alumno.
          </p>
        </div>
        <ThemeToggle />
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <form
        className="mt-6 space-y-4 rounded-lg border border-line bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          registrar();
        }}
      >
        <Campo label="Evento">
          <select
            className={inputCls}
            value={eventoId}
            onChange={(e) => setEventoId(e.target.value)}
          >
            <option value="">Selecciona un evento…</option>
            {eventos?.items.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.nombre} ({ev.tipo})
              </option>
            ))}
          </select>
        </Campo>

        <Campo label="QR del alumno (UUID)">
          <input
            className={inputCls}
            value={qr}
            onChange={(e) => setQr(e.target.value)}
            placeholder="Pega aquí el contenido del QR"
            autoFocus
          />
        </Campo>

        <button
          type="submit"
          className={btnPrimario}
          disabled={!eventoId || !qr.trim() || procesando}
        >
          {procesando ? 'Registrando…' : 'Registrar asistencia'}
        </button>

        {resultado && (
          <div className="mt-2">
            <Alerta tipo={resultado.resultado === 'creado' ? 'ok' : 'error'}>
              {resultado.resultado === 'creado' && 'Asistencia registrada correctamente.'}
              {resultado.resultado === 'ya_existente' &&
                'Ya registrado: el alumno ya consta en este evento.'}
              {resultado.resultado === 'ya_registrado_hoy' &&
                'Este alumno ya tiene asistencia registrada hoy para este evento.'}
              {resultado.resultado === 'dia_no_valido' &&
                'Hoy no corresponde asistencia para este evento.'}
              {resultado.resultado === 'error' && `No se registró: ${resultado.motivo ?? 'error'}`}
            </Alerta>
          </div>
        )}
      </form>
    </div>
  );
}
