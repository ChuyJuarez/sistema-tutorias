import type { ReactNode } from 'react';

export function Modal({
  titulo,
  onClose,
  children,
  ancho = 'max-w-lg',
}: {
  titulo: string;
  onClose: () => void;
  children: ReactNode;
  ancho?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-6"
      onClick={onClose}
    >
      <div
        className={`mt-8 w-full ${ancho} rounded-lg border border-slate-700 bg-slate-900 p-6 shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white" aria-label="Cerrar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Campo({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm text-slate-300">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  );
}

export const inputCls =
  'mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100';

export const btnPrimario =
  'rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50';

export const btnSecundario =
  'rounded bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-50';

export const btnPeligro =
  'rounded bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-50';

export function Alerta({ tipo, children }: { tipo: 'error' | 'ok'; children: ReactNode }) {
  const cls =
    tipo === 'error'
      ? 'border-red-800 bg-red-950/50 text-red-300'
      : 'border-emerald-800 bg-emerald-950/50 text-emerald-300';
  return <div className={`rounded border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}
