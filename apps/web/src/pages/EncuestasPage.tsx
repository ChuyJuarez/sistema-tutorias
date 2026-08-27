import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { EncuestaInfo, RespuestaDetalle } from '@sistema-tutorias/shared';

import {
  apiDesactivarEncuesta,
  apiEditarEncuesta,
  apiCrearEncuesta,
  apiListEncuestas,
  apiListCarreras,
  apiListEncuestasVisibles,
  apiResultadosDetalle,
  apiResultadosEncuesta,
} from '../lib/api';
import { useAuthStore } from '../store/auth';
import { Alerta, btnPrimario, btnSecundario, Modal } from '../components/ui';
import ConstructorEncuesta, { type DatosEncuesta } from '../components/ConstructorEncuesta';
import ResultadosEncuestaView from '../components/ResultadosEncuesta';

export default function EncuestasPage() {
  const user = useAuthStore((s) => s.user);
  const permisos = user?.permisos ?? [];
  const puedeGestionar = permisos.includes('encuestas.gestionar');

  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<EncuestaInfo | null>(null);
  const [resultadosDe, setResultadosDe] = useState<string | null>(null);
  const [verDetalle, setVerDetalle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    data: encuestas,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['encuestas'],
    queryFn: () => (puedeGestionar ? apiListEncuestas() : apiListEncuestasVisibles()),
  });

  const { data: carreras } = useQuery({ queryKey: ['carreras'], queryFn: apiListCarreras });
  const { data: resultados, refetch: refetchResultados } = useQuery({
    queryKey: ['encuestas-resultados', resultadosDe],
    queryFn: () => apiResultadosEncuesta(resultadosDe!),
    enabled: resultadosDe !== null,
  });
  const { data: detalle } = useQuery({
    queryKey: ['encuestas-detalle', resultadosDe],
    queryFn: () => apiResultadosDetalle(resultadosDe!),
    enabled: verDetalle && resultadosDe !== null && puedeGestionar,
  });

  const guardar = async (datos: DatosEncuesta, id?: string) => {
    try {
      const body = {
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        schema: datos.schema,
        alcance: datos.alcance,
        carreraId: datos.carreraId,
        fechaInicio: datos.fechaInicio,
        fechaFin: datos.fechaFin,
      };
      if (id) {
        await apiEditarEncuesta(id, body);
      } else {
        await apiCrearEncuesta(body);
      }
      setCreando(false);
      setEditando(null);
      refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar');
    }
  };

  const desactivar = async (id: string) => {
    if (!window.confirm('¿Desactivar esta encuesta?')) return;
    try {
      await apiDesactivarEncuesta(id);
      refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error');
    }
  };

  const abrirResultados = (id: string) => {
    setResultadosDe(id);
    setVerDetalle(false);
    refetchResultados();
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Encuestas</h1>
        {puedeGestionar && (
          <button className={btnPrimario} onClick={() => setCreando(true)}>
            Nueva encuesta
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <Alerta tipo="error">{error}</Alerta>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-elevated text-left text-subtle">
            <tr>
              <th className="px-4 py-3">Título</th>
              <th className="px-4 py-3">Alcance</th>
              <th className="px-4 py-3">Carrera</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Respuestas</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isLoading && (
              <tr>
                <td className="px-4 py-3 text-muted" colSpan={6}>
                  Cargando…
                </td>
              </tr>
            )}
            {encuestas?.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3">{e.titulo}</td>
                <td className="px-4 py-3 text-subtle">{e.alcance}</td>
                <td className="px-4 py-3 text-subtle">{e.carrera?.nombre ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`badge ${e.activa === false ? 'badge-danger' : 'badge-success'}`}
                  >
                    {e.activa === false ? 'inactiva' : 'activa'}
                  </span>
                </td>
                <td className="px-4 py-3 text-subtle">{e._count?.respuestas ?? 0}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                      onClick={() => abrirResultados(e.id)}
                    >
                      Resultados
                    </button>
                    {puedeGestionar && (
                      <>
                        <button
                          className="rounded bg-elevated px-2 py-1 text-xs text-fg hover:bg-hover"
                          onClick={() => setEditando(e as EncuestaInfo)}
                        >
                          Editar
                        </button>
                        {e.activa !== false && (
                          <button
                            className="rounded bg-danger px-2 py-1 text-xs text-white hover:bg-danger/90"
                            onClick={() => desactivar(e.id)}
                          >
                            Desactivar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(creando || editando) && (
        <Modal
          titulo={editando ? 'Editar encuesta' : 'Nueva encuesta'}
          onClose={() => {
            setCreando(false);
            setEditando(null);
          }}
        >
          <ConstructorEncuesta
            initial={editando ? { ...editando, schema: editando.schema } : null}
            carreras={carreras}
            onCancel={() => {
              setCreando(false);
              setEditando(null);
            }}
            onSave={(datos) => guardar(datos, editando?.id)}
          />
        </Modal>
      )}

      {resultadosDe && (
        <Modal titulo="Resultados" onClose={() => setResultadosDe(null)} ancho="max-w-3xl">
          {resultados && <ResultadosEncuestaView data={resultados} />}
          {puedeGestionar && (
            <div className="mt-4">
              <button className={btnSecundario} onClick={() => setVerDetalle((v) => !v)}>
                {verDetalle ? 'Ocultar' : 'Ver'} detalle individual
              </button>
              {verDetalle && <DetalleTabla detalle={detalle ?? []} />}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function DetalleTabla({ detalle }: { detalle: RespuestaDetalle[] }) {
  if (detalle.length === 0) {
    return <p className="mt-3 text-sm text-muted">Sin respuestas.</p>;
  }
  const claves = detalle[0] ? Object.keys(detalle[0]!.respuestas ?? {}) : [];
  return (
    <div className="mt-3 max-h-[50vh] overflow-y-auto rounded-lg border border-line">
      <table className="w-full text-xs">
        <thead className="bg-elevated text-left text-subtle">
          <tr>
            <th className="px-3 py-2">Matrícula</th>
            <th className="px-3 py-2">Nombre</th>
            {claves.map((k) => (
              <th key={k} className="px-3 py-2">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {detalle.map((r) => (
            <tr key={r.alumnoId}>
              <td className="px-3 py-2 text-subtle">{r.matricula}</td>
              <td className="px-3 py-2">
                {r.nombre} {r.apellidos}
              </td>
              {claves.map((k) => (
                <td key={k} className="px-3 py-2 text-fg">
                  {String(r.respuestas[k] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
