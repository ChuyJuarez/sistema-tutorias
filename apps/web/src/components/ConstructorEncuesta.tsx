import { useState } from 'react';

import { ALCANCES_ENCUESTA, TIPOS_PREGUNTA, type Pregunta } from '@sistema-tutorias/shared';

import { btnPrimario, btnSecundario, Campo, inputCls } from './ui';

export interface DatosEncuesta {
  titulo: string;
  descripcion: string;
  schema: Pregunta[];
  alcance: string;
  carreraId: string | null;
  fechaInicio: string;
  fechaFin: string;
}

interface Props {
  initial?: Partial<DatosEncuesta> | null;
  carreras?: Array<{ id: string; nombre: string }>;
  isSaving?: boolean;
  onCancel: () => void;
  onSave: (datos: DatosEncuesta) => void;
}

function borradorVacio(): Borrador {
  return { id: '', tipo: 'opcion_multiple', titulo: '', opciones: [''], requerida: true };
}

interface Borrador {
  id: string;
  tipo: Pregunta['tipo'];
  titulo: string;
  opciones?: string[];
  min?: number;
  max?: number;
  requerida: boolean;
}

export default function ConstructorEncuesta({
  initial,
  carreras,
  isSaving,
  onCancel,
  onSave,
}: Props) {
  const [titulo, setTitulo] = useState(initial?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(initial?.descripcion ?? '');
  const [alcance, setAlcance] = useState(initial?.alcance ?? 'facultad');
  const [carreraId, setCarreraId] = useState(initial?.carreraId ?? '');
  const [fechaInicio, setFechaInicio] = useState(initial?.fechaInicio?.slice(0, 10) ?? '');
  const [fechaFin, setFechaFin] = useState(initial?.fechaFin?.slice(0, 10) ?? '');
  const [preguntas, setPreguntas] = useState<Pregunta[]>(initial?.schema ?? []);
  const [borrador, setBorrador] = useState<Borrador>(borradorVacio());
  const [error, setError] = useState<string | null>(null);

  const actualizarBorrador = (patch: Partial<Borrador>) => setBorrador((b) => ({ ...b, ...patch }));

  const agregarPregunta = () => {
    if (!borrador.titulo.trim()) {
      setError('La pregunta necesita un título');
      return;
    }
    if (borrador.tipo === 'opcion_multiple' && !(borrador.opciones ?? []).some((o) => o.trim())) {
      setError('Agrega al menos una opción');
      return;
    }
    if (borrador.tipo === 'escala' && (borrador.min === undefined || borrador.max === undefined)) {
      setError('La escala requiere mínimo y máximo');
      return;
    }

    const base = {
      id: `q${Date.now()}`,
      titulo: borrador.titulo.trim(),
      requerida: borrador.requerida,
    };
    let nueva: Pregunta;
    if (borrador.tipo === 'opcion_multiple') {
      nueva = { ...base, tipo: 'opcion_multiple', opciones: borrador.opciones ?? [] };
    } else if (borrador.tipo === 'escala') {
      nueva = { ...base, tipo: 'escala', min: borrador.min ?? 0, max: borrador.max ?? 5 };
    } else if (borrador.tipo === 'numerico') {
      nueva = { ...base, tipo: 'numerico', min: borrador.min, max: borrador.max };
    } else {
      nueva = { ...base, tipo: 'texto' };
    }

    setPreguntas((p) => [...p, nueva]);
    setBorrador(borradorVacio());
    setError(null);
  };

  const guardar = () => {
    setError(null);
    if (!titulo.trim() || !descripcion.trim()) {
      setError('El título y la descripción son obligatorios');
      return;
    }
    if (!fechaInicio || !fechaFin || new Date(fechaFin) <= new Date(fechaInicio)) {
      setError('Revisa las fechas de la encuesta');
      return;
    }
    if (alcance === 'carrera' && !carreraId) {
      setError('Indica la carrera');
      return;
    }
    if (preguntas.length === 0) {
      setError('Agrega al menos una pregunta');
      return;
    }
    onSave({
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      schema: preguntas,
      alcance,
      carreraId: alcance === 'carrera' ? carreraId : null,
      fechaInicio: new Date(fechaInicio).toISOString(),
      fechaFin: new Date(fechaFin).toISOString(),
    });
  };

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <Campo label="Título">
        <input className={inputCls} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </Campo>
      <Campo label="Descripción">
        <textarea
          rows={2}
          className={inputCls}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </Campo>

      <Campo label="Alcance">
        <select className={inputCls} value={alcance} onChange={(e) => setAlcance(e.target.value)}>
          {ALCANCES_ENCUESTA.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </Campo>

      {alcance === 'carrera' && (
        <Campo label="Carrera">
          <select
            className={inputCls}
            value={carreraId}
            onChange={(e) => setCarreraId(e.target.value)}
          >
            <option value="">Selecciona…</option>
            {carreras?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo label="Fecha inicio">
          <input
            type="date"
            className={inputCls}
            value={fechaInicio}
            onChange={(e) => setFechaInicio(e.target.value)}
          />
        </Campo>
        <Campo label="Fecha fin">
          <input
            type="date"
            className={inputCls}
            value={fechaFin}
            onChange={(e) => setFechaFin(e.target.value)}
          />
        </Campo>
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-950 p-4">
        <h3 className="text-sm font-semibold text-slate-300">Preguntas ({preguntas.length})</h3>
        <div className="mt-3 space-y-2">
          {preguntas.map((p) => (
            <div
              key={p.id}
              className="rounded border border-slate-800 bg-slate-900 px-3 py-2 text-sm"
            >
              <span className="text-slate-200">{p.titulo}</span>
              <span className="ml-2 text-xs text-slate-500">
                [{p.tipo}]{p.requerida ? ' *' : ''}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded border border-slate-800 p-3">
          <div className="grid grid-cols-[1fr_auto_auto] items-end gap-2">
            <Campo label="Título de la nueva pregunta">
              <input
                className={inputCls}
                value={borrador.titulo}
                onChange={(e) => actualizarBorrador({ titulo: e.target.value })}
              />
            </Campo>
            <Campo label="Tipo">
              <select
                className={inputCls}
                value={borrador.tipo}
                onChange={(e) => actualizarBorrador({ tipo: e.target.value as Pregunta['tipo'] })}
              >
                {TIPOS_PREGUNTA.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Campo>
            <label className="flex items-center gap-1 pb-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={borrador.requerida}
                onChange={(e) => actualizarBorrador({ requerida: e.target.checked })}
              />
              Obligatoria
            </label>
          </div>

          {borrador.tipo === 'opcion_multiple' && (
            <Campo label="Opciones (una por línea)">
              <textarea
                rows={3}
                className={inputCls}
                value={borrador.opciones?.join('\n') ?? ''}
                onChange={(e) => actualizarBorrador({ opciones: e.target.value.split('\n') })}
              />
            </Campo>
          )}
          {(borrador.tipo === 'escala' || borrador.tipo === 'numerico') && (
            <div className="grid grid-cols-2 gap-2">
              <Campo label="Mínimo">
                <input
                  type="number"
                  className={inputCls}
                  value={borrador.min ?? ''}
                  onChange={(e) =>
                    actualizarBorrador({
                      min: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                />
              </Campo>
              <Campo label="Máximo">
                <input
                  type="number"
                  className={inputCls}
                  value={borrador.max ?? ''}
                  onChange={(e) =>
                    actualizarBorrador({
                      max: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                />
              </Campo>
            </div>
          )}

          <button type="button" className={`${btnSecundario} mt-2`} onClick={agregarPregunta}>
            Agregar pregunta
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" className={btnSecundario} onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className={btnPrimario} disabled={isSaving}>
          {isSaving ? 'Guardando…' : 'Guardar encuesta'}
        </button>
      </div>
    </form>
  );
}
