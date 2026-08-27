# Guía de diseño — Sistema de Tutorías (Facultad de Ciencias, UABJO)

Sistema de diseño del panel web (`apps/web`) basado en la identidad visual de la Facultad
de Ciencias. Incluye paleta institucional, tokens de tema (claro/oscuro), selectores de
fecha accesibles y pautas de accesibilidad.

## 1. Paleta institucional (del logo)

| Token | Hex | Propósito |
| --- | --- | --- |
| `--brand-navy` (Primario) | `#14143C` | Navegación principal, encabezados, base de botones primarios en modo claro |
| `--brand-navy-deep` (Primario oscuro) | `#0A0A28` | Hover de botones primarios, superficies elevadas en modo oscuro |
| `--brand-lavender` (Secundario) | `#C0C1D5` | Texto decorativo de navegación, detalles |
| `--brand-accent` (Acento) | `#4A4A8C` | Botones de acción secundaria, enlaces activos, gráficas |

Neutros: blanco `#FFFFFF` y negro `#0A0A0A` del logo como base; el resto de la escala de
grises deriva de los tokens semánticos de abajo.

## 2. Tokens de tema (claro / oscuro)

Definidos en `apps/web/src/index.css` (`:root` = claro, `.dark` = oscuro) y expuestos a
Tailwind v4 vía `@theme inline` (utilidades `bg-bg`, `bg-surface`, `border-line`,
`text-fg`, `bg-primary`, `badge-success`, etc.). El modo oscuro **no** usa el primario como
fondo de página completo: usa el gris muy oscuro neutro `#121218` y reserva
`#14143C`/`#4A4A8C` como marca sobre él.

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--bg` | `#F4F4F8` | `#121218` | Fondo de página |
| `--bg-surface` | `#FFFFFF` | `#1B1B26` | Tarjetas, modales, tablas |
| `--bg-elevated` | `#ECECF4` | `#23232F` | Cabeceras de tabla, paneles anidados, botones neutros |
| `--bg-hover` | `#E3E4F0` | `#2D2D3F` | Hover de filas/botones, pestaña activa |
| `--border` | `#D8D9E6` | `#32324A` | Bordes suaves |
| `--border-strong` | `#B7B8CA` | `#484866` | Bordes de inputs, bordes fuertes |
| `--fg` | `#14143C` | `#E9EAF6` | Texto principal |
| `--fg-secondary` | `#5B5C74` | `#B4B5CC` | Texto secundario |
| `--fg-muted` | `#67687F` | `#83849E` | Texto apagado/captions |
| `--primary` | `#14143C` | `#4A4A8C` | Fondo de botones primarios |
| `--primary-hover` | `#0A0A28` | `#5C5CAA` | Hover de botones primarios |
| `--on-primary` | `#FFFFFF` | `#FFFFFF` | Texto sobre botones primarios |
| `--accent` | `#4A4A8C` | `#5C5CAA` | Acciones secundarias, gráficas, enlaces |
| `--nav-bg` | `#14143C` | `#14143C` | Barra de navegación (marca en ambos modos) |
| `--nav-active` | `#4A4A8C` | `#4A4A8C` | Elemento activo de navegación |

### Estados (éxito / advertencia / error / información)

| Estado | Token | Claro | Oscuro |
| --- | --- | --- | --- |
| Éxito | `--success` / `--success-soft` | `#166534` / `#DCFCE7` | `#4ADE80` / `#153426` |
| Advertencia | `--warning` / `--warning-soft` | `#B45309` / `#FEF3C7` | `#FBBF24` / `#3A2E12` |
| Error | `--danger` / `--danger-soft` | `#B91C1C` / `#FEE2E2` | `#F87171` / `#3A1414` |
| Información | `--info` / `--info-soft` | `#1D4ED8` / `#DBEAFE` | `#60A5FA` / `#14263E` |

## 3. Modo claro/oscuro

- Selector `ThemeToggle` (claro / oscuro / según el sistema) en la barra de navegación
  (todas las pantallas con `RoleLayout`), en el login y en la pantalla de asistencia.
- Persistencia en `localStorage` (`tutorias-theme`); por defecto respeta
  `prefers-color-scheme` la primera vez.
- Un script inline en `index.html` aplica la clase `.dark` antes de renderizar (sin FOUC);
  la transición entre modos usa la clase `theme-anim` (colores) durante 350 ms.
- Componentes propensos a romperse ya cubiertos: modales (usan `bg-surface`), inputs
  (`bg-bg`), barras de scroll (tema), selects nativos (`color-scheme`), gráficas
  (barras hechas en CSS con `bg-accent`/`bg-elevated`).

## 4. Selectores de fecha/hora

- Los inputs `date`/`datetime-local` conservan el nativo. La visibilidad del ícono de
  calendario se garantiza con `color-scheme` (que en modo oscuro pinta el ícono claro en
  Chromium) y un filtro CSS en modo claro que lo tiñe con el azul institucional
  (`::-webkit-calendar-picker-indicator`).
- Los selectores de fecha afectados: eventos (inicio/fin), sesiones de tutoría, periodos
  académicos, encuestas, historial y calificaciones.

## 5. Accesibilidad (contraste)

Verificado con cálculo WCAG relativo (todas las parejas clave ≥ 4.5:1):

| Pareja | Ratio |
| --- | --- |
| Blanco sobre `#14143C` (botón primario claro, nav) | 17.57:1 |
| Blanco sobre `#0A0A28` (hover primario) | 19.32:1 |
| Blanco sobre `#4A4A8C` (botón primario oscuro) | 7.93:1 |
| Texto `#14143C` sobre blanco | 17.57:1 |
| Texto secundario claro `#5B5C74` sobre blanco | 6.51:1 |
| Texto apagado claro `#67687F` sobre `#F4F4F8` | 4.95:1 |
| Texto `#E9EAF6` sobre `#121218` (oscuro) | 15.61:1 |
| Lavanda `#C0C1D5` sobre `#14143C` (nav) | 9.90:1 |
| Badges (success/danger/warning/info) claro y oscuro | 4.51:1 – 7.96:1 |

## 6. Componentes visuales

- **Badges de estado**: clases `.badge badge-success|danger|warning|info|neutral`
  (definidas en `index.css` con `@apply`).
- **Botones**: `btnPrimario` (fondo `--primary`), `btnSecundario` (superficie + borde),
  `btnPeligro` (fondo `--danger`).
- **Barras/gráficas**: pista `bg-elevated`, relleno `bg-accent`.

## 7. Navegación

El panel lateral usa `--nav-bg` (`#14143C`) en ambos modos, texto blanco/lavanda, y el
elemento activo con `--nav-active` (`#4A4A8C`). Esto cumple la regla de reservar el primario
para navegación/acentos y mantener el fondo de página neutro en modo oscuro.
