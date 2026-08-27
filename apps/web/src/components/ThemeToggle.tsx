import { useEffect, useState } from 'react';

type Tema = 'light' | 'dark';

const KEY = 'tutorias-theme';
const OPCIONES: Array<{ valor: Tema; etiqueta: string; icono: string; titulo: string }> = [
  { valor: 'light', etiqueta: 'Claro', icono: '☀️', titulo: 'Tema claro' },
  { valor: 'dark', etiqueta: 'Oscuro', icono: '🌙', titulo: 'Tema oscuro' },
];

function resolverSistema(): Tema {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function leerGuardado(): Tema | null {
  const guardado = localStorage.getItem(KEY);
  return guardado === 'light' || guardado === 'dark' ? guardado : null;
}

function aplicar(tema: Tema): void {
  const root = document.documentElement;
  root.classList.toggle('dark', tema === 'dark');
  root.style.colorScheme = tema === 'dark' ? 'dark' : 'light';
}

export default function ThemeToggle() {
  // Sin preferencia guardada se respeta el sistema la primera vez.
  const [tema, setTema] = useState<Tema>(() => leerGuardado() ?? resolverSistema());

  useEffect(() => {
    localStorage.setItem(KEY, tema);
    aplicar(tema);
  }, [tema]);

  const cambiar = (nuevo: Tema) => {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    setTema(nuevo);
    window.setTimeout(() => root.classList.remove('theme-anim'), 350);
  };

  return (
    <div
      role="group"
      aria-label="Cambiar tema"
      className="inline-flex items-center gap-1 rounded-lg bg-white/10 p-1"
    >
      {OPCIONES.map((op) => (
        <button
          key={op.valor}
          type="button"
          title={op.titulo}
          aria-pressed={tema === op.valor}
          onClick={() => cambiar(op.valor)}
          className={`rounded px-2 py-1 text-xs ${
            tema === op.valor
              ? 'bg-nav-active text-white'
              : 'text-white/70 hover:bg-white/10 hover:text-white'
          }`}
        >
          <span aria-hidden="true">{op.icono}</span>
          <span className="sr-only">{op.etiqueta}</span>
        </button>
      ))}
    </div>
  );
}
