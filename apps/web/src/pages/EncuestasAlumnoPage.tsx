import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { EncuestaInfo } from '@sistema-tutorias/shared';

import { apiEncuestasActivas, apiResponderEncuesta } from '../lib/api';
import { Alerta, btnPrimario, Modal } from '../components/ui';
import FormularioEncuesta from '../components/FormularioEncuesta';

export default function EncuestasAlumnoPage() {
  const queryClient = useQueryClient();
  const [respondiendo, setRespondiendo] = useState<EncuestaInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: encuestas, isLoading } = useQuery({
    queryKey: ['encuestas-activas'],
    queryFn: apiEncuestasActivas,
  });

  const responder = useMutation({
    mutationFn: (respuestas: Record<string, unknown>) =>
      apiResponderEncuesta(respondiendo!.id, respuestas),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['encuestas-activas'] });
      setRespondiendo(null);
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Error al enviar'),
  });

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">Encuestas pendientes</h1>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {isLoading && <p className="text-slate-400">Cargando…</p>}
        {encuestas?.length === 0 && (
          <p className="text-slate-400">No tienes encuestas pendientes por responder.</p>
        )}
        {encuestas?.map((e) => (
          <div key={e.id} className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-100">{e.titulo}</h2>
                <p className="mt-1 text-sm text-slate-400">{e.descripcion}</p>
              </div>
              <button className={btnPrimario} onClick={() => setRespondiendo(e)}>
                Responder
              </button>
            </div>
          </div>
        ))}
      </div>

      {respondiendo && (
        <Modal titulo={respondiendo.titulo} onClose={() => setRespondiendo(null)} ancho="max-w-2xl">
          <p className="mb-4 text-sm text-slate-400">{respondiendo.descripcion}</p>
          <FormularioEncuesta
            schema={respondiendo.schema}
            isSubmitting={responder.isPending}
            onCancel={() => setRespondiendo(null)}
            onSubmit={(respuestas) => responder.mutate(respuestas)}
          />
        </Modal>
      )}
    </div>
  );
}
