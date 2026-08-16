import { useState } from 'react';

import type { Pregunta } from '@sistema-tutorias/shared';

import { btnPrimario, btnSecundario, inputCls } from './ui';

interface Props {
  schema: Pregunta[];
  isSubmitting?: boolean;
  onSubmit: (respuestas: Record<string, unknown>) => void;
  onCancel?: () => void;
}

export default function FormularioEncuesta({ schema, isSubmitting, onSubmit, onCancel }: Props) {
  const [valores, setValores] = useState<Record<string, unknown>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});

  const setValor = (id: string, valor: unknown) => setValores((v) => ({ ...v, [id]: valor }));

  const validar = (): boolean => {
    const errs: Record<string, string> = {};
    for (const p of schema) {
      const v = valores[p.id];
      const vacio = v === undefined || v === null || v === '';
      if (vacio && p.requerida) {
        errs[p.id] = 'Esta pregunta es obligatoria';
        continue;
      }
      if (vacio) {
        continue;
      }
      if (p.tipo === 'opcion_multiple' && !p.opciones?.includes(String(v))) {
        errs[p.id] = 'Selecciona una opción válida';
      }
      if (p.tipo === 'escala') {
        const n = Number(v);
        if (!Number.isInteger(n) || n < (p.min ?? 0) || n > (p.max ?? 0)) {
          errs[p.id] = `Debe ser un valor entre ${p.min} y ${p.max}`;
        }
      }
      if (p.tipo === 'numerico') {
        const n = Number(v);
        if (!Number.isFinite(n)) {
          errs[p.id] = 'Debe ser un número válido';
        }
      }
    }
    setErrores(errs);
    return Object.keys(errs).length === 0;
  };

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (validar()) {
          onSubmit(valores);
        }
      }}
    >
      {schema.map((p) => {
        const error = errores[p.id];
        return (
          <div key={p.id} className="rounded-lg border border-slate-700 bg-slate-950 p-4">
            <p className="text-sm font-medium text-slate-200">
              {p.titulo}
              {p.requerida && <span className="ml-1 text-red-400">*</span>}
            </p>

            {p.tipo === 'opcion_multiple' && (
              <div className="mt-2 space-y-1">
                {p.opciones?.map((op) => (
                  <label key={op} className="flex items-center gap-2 text-sm text-slate-300">
                    <input
                      type="radio"
                      name={`pregunta-${p.id}`}
                      checked={valores[p.id] === op}
                      onChange={() => setValor(p.id, op)}
                    />
                    {op}
                  </label>
                ))}
              </div>
            )}

            {p.tipo === 'escala' && (
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from(
                  { length: (p.max ?? 5) - (p.min ?? 1) + 1 },
                  (_, i) => (p.min ?? 1) + i,
                ).map((n) => (
                  <label key={n} className="flex items-center gap-1 text-sm text-slate-300">
                    <input
                      type="radio"
                      name={`pregunta-${p.id}`}
                      checked={Number(valores[p.id]) === n}
                      onChange={() => setValor(p.id, n)}
                    />
                    {n}
                  </label>
                ))}
              </div>
            )}

            {p.tipo === 'numerico' && (
              <label className="mt-2 block">
                <span className="sr-only">{p.titulo}</span>
                <input
                  type="number"
                  className={`${inputCls} mt-2`}
                  min={p.min ?? undefined}
                  max={p.max ?? undefined}
                  value={(valores[p.id] as string | number | undefined) ?? ''}
                  onChange={(e) => setValor(p.id, e.target.value)}
                />
              </label>
            )}

            {p.tipo === 'texto' && (
              <label className="mt-2 block">
                <span className="sr-only">{p.titulo}</span>
                <textarea
                  rows={2}
                  className={`${inputCls} mt-2`}
                  value={(valores[p.id] as string | undefined) ?? ''}
                  onChange={(e) => setValor(p.id, e.target.value)}
                />
              </label>
            )}

            {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
          </div>
        );
      })}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className={btnSecundario} onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className={btnPrimario} disabled={isSubmitting}>
          {isSubmitting ? 'Enviando…' : 'Enviar respuestas'}
        </button>
      </div>
    </form>
  );
}
