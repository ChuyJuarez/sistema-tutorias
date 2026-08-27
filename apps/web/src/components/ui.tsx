import type { ReactNode } from 'react';

/**
 * Modal con alto acotado al viewport: el encabezado queda fijo y el contenido
 * tiene su propio scroll interno (evita que el scroll del documento se desplace
 * cuando el contenido es largo, p. ej. el historial del alumno).
 */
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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className={`mt-4 flex max-h-[calc(100vh-2rem)] w-full ${ancho} flex-col rounded-lg border border-line bg-surface p-5 shadow-xl sm:mt-8 sm:max-h-[calc(100vh-4rem)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onClose} className="text-subtle hover:text-fg" aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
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
      <span className="block text-sm text-fg">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export const inputCls =
  'mt-1 w-full rounded border border-line-strong bg-bg px-3 py-2 text-sm text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

export const btnPrimario =
  'rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50';

export const btnSecundario =
  'rounded border border-line bg-surface px-4 py-2 text-sm text-fg hover:bg-elevated disabled:opacity-50';

export const btnPeligro =
  'rounded bg-danger px-4 py-2 text-sm font-semibold text-white hover:bg-danger/90 disabled:opacity-50';

export function Alerta({ tipo, children }: { tipo: 'error' | 'ok'; children: ReactNode }) {
  const cls =
    tipo === 'error'
      ? 'border-danger/40 bg-danger-soft text-danger'
      : 'border-success/40 bg-success-soft text-success';
  return <div className={`rounded border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}
