import type { ResultadoPregunta, ResultadosEncuesta } from '@sistema-tutorias/shared';

function BarraDistribucion({
  distribucion,
  opciones,
  total,
}: {
  distribucion?: Record<string, number>;
  opciones?: string[];
  total: number;
}) {
  const etiquetas = opciones ?? (distribucion ? Object.keys(distribucion) : []);
  if (etiquetas.length === 0) {
    return <p className="text-sm text-muted">Sin respuestas.</p>;
  }
  return (
    <div className="mt-2 space-y-1.5">
      {etiquetas.map((op) => {
        const n = distribucion?.[op] ?? 0;
        const pct = total > 0 ? Math.round((n / total) * 100) : 0;
        return (
          <div key={op} className="flex items-center gap-2">
            <span className="w-44 truncate text-xs text-fg">{op}</span>
            <div className="h-4 flex-1 overflow-hidden rounded bg-elevated">
              <div className="h-4 rounded bg-accent" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-20 text-right text-xs text-subtle">
              {n} ({pct}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}

function PreguntaResultado({ p }: { p: ResultadoPregunta }) {
  return (
    <div className="rounded-lg border border-line-strong bg-bg p-4">
      <p className="text-sm font-medium text-fg">
        {p.titulo}
        <span className="ml-2 text-xs font-normal text-muted">
          ({p.respondidas}/{p.total} respondidas)
        </span>
      </p>
      {(p.tipo === 'opcion_multiple' || p.tipo === 'escala' || p.tipo === 'numerico') && (
        <BarraDistribucion
          distribucion={p.distribucion}
          opciones={p.tipo === 'opcion_multiple' ? p.opciones : undefined}
          total={p.total}
        />
      )}
      {(p.tipo === 'escala' || p.tipo === 'numerico') && p.promedio !== null && (
        <p className="mt-2 text-xs text-subtle">
          Promedio: <strong className="text-fg">{p.promedio?.toFixed(2)}</strong> · Mín:{' '}
          {p.min} · Máx: {p.max}
        </p>
      )}
      {p.tipo === 'texto' && (
        <p className="mt-1 text-xs text-muted">{p.respondidas} respuestas de texto.</p>
      )}
    </div>
  );
}

export default function ResultadosEncuestaView({ data }: { data: ResultadosEncuesta }) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-fg">{data.encuesta.titulo}</h3>
        <p className="text-sm text-subtle">{data.encuesta.descripcion}</p>
        <p className="mt-1 text-sm text-subtle">
          Total de respuestas:{' '}
          <strong className="text-fg">{data.encuesta.totalRespuestas}</strong>
        </p>
      </div>
      {data.preguntas.map((p) => (
        <PreguntaResultado key={p.preguntaId} p={p} />
      ))}
    </div>
  );
}
