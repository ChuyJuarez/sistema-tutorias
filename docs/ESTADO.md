# Estado del Proyecto

## Fase 13 — Eventos recurrentes, una asistencia por día y fix de horas del evento (completada)

- **Fecha:** 2026-08-27
- **Entregables:**
  - **Modelo Evento recurrente**: campos `esRecurrente` (boolean, default false) y
    `diasSemana` (`LUN|MAR|MIE|JUE|VIE|SAB|DOM`, vacío si no recurrente). Se reutilizan
    `fechaInicio`/`fechaFin` como rango de la recurrencia. Migración
    `20260827060000_fase13_eventos_recurrentes`.
  - **AsistenciaEvento.fecha**: columna `DATE` (solo día) calculada por el servidor a partir
    de `fechaHoraLocal` (día UTC, `startOfDay`) al insertar — nunca la envía el cliente. La
    migración rellena los registros existentes desde `fechaHoraLocal` (no cambia datos
    previos de eventos no recurrentes).
  - **Nueva restricción única `(eventoId, alumnoId, fecha)`**: garantiza una sola asistencia
    contable por alumno/evento/día natural. Se conserva la única `(eventoId, alumnoId,
    syncUuid)` para la idempotencia de reintentos de la Fase 5.
  - **Validación al registrar** (POST y batch):
    - No recurrente: mismo comportamiento de Fase 5 (una asistencia por alumno por evento).
    - Recurrente: si el día de `fechaHoraLocal` no está en `diasSemana` → **`dia_no_valido`**
      (no se guarda); si ya existe asistencia del alumno ese día → **`ya_registrado_hoy`**.
    - El reenvío del mismo `syncUuid` sigue devolviendo **`ya_existente`** (chequeo de
      idempotencia antes de la regla de recurrencia). La respuesta por item del batch mantiene
      el mismo formato (`index`, `resultado`, `motivo`); solo se ampliaron los valores posibles
      del catálogo de resultados.
  - **Horas extracurriculares**: sin cambios de lógica; el cálculo ya suma por registro
    (`suma[tipo] += horasOtorgadas` por asistencia), así que N días válidos de un recurrente de
    H horas = N×H (verificado con test).
  - **`GET /eventos/:id/ocurrencias?desde=&hasta=`**: calcula al vuelo las fechas válidas del
    evento recurrente en el rango (máx. 366 días como defensa), para la agenda del frontend.
  - **Fix bug de horas otorgadas**: la causa raíz era el input en `EventosPage.tsx` con
    `min={0.1}` + `step="0.5"`, que generaba la secuencia rara (0.6, 1.1, 1.6…). Se cambió a
    `min={0.25}` + `step="0.25"` y el esquema compartido a `min 0.25` (sin `multipleOf`, se
    aceptan valores como 1, 1.5, 2, 3). Se verificó creación y edición (el valor se recarga
    correctamente con `String(e.horasOtorgadas)`).
  - **Frontend**: switch "Evento recurrente" con selector multi-día Lun-Dom en el formulario
    de eventos; columna "Recurrencia" en la tabla; modal "Ocurrencias" (agenda por día) para
    eventos recurrentes; mensajes distintos en la pantalla de asistencia web para
    `ya_registrado_hoy` ("Este alumno ya tiene asistencia registrada hoy para este evento") y
    `dia_no_valido` ("Hoy no corresponde asistencia para este evento").
  - **Pruebas de integración Fase 13** (6 nuevas; suite total **113/113**): lunes y jueves
    válidos → creado; martes → `dia_no_valido`; segundo escaneo el mismo lunes (syncUuid
    distinto) → `ya_registrado_hoy`; reenvío del mismo syncUuid → `ya_existente`; horas = 2×
    horasOtorgadas; batch por item con los nuevos resultados; evento no recurrente sin
    regresión (Fase 5); ocurrencias ordenadas; esquema acepta 1/1.5/2/3 y rechaza 0.1.
- **Decisiones por ambigüedad:**
  - `fecha` se calcula como **día UTC** de `fechaHoraLocal` (el servidor no conoce la zona del
    evento; se usa la misma base para validar el día de la semana y la unicidad, de modo que
    ambas reglas son consistentes). En escaneos cercanos a medianoche la fecha local del
    dispositivo podría diferir del día UTC; se documenta como limitación.
  - `horasOtorgadas`: mínimo **0.25** y `step` 0.25 en el formulario; el backend acepta
    cualquier decimal ≥ 0.25 (no se restringe a múltiplos).
  - El catálogo de resultados del batch se amplía (`creado | ya_existente | ya_registrado_hoy
    | dia_no_valido | error`) sin cambiar la forma de la respuesta.
- **Deuda técnica / pendientes:**
  - **apps/mobile no se tocó (restricción de la fase)**: `sync.ts` solo marca como
    sincronizados los resultados `creado`/`ya_existente`; ante `ya_registrado_hoy` o
    `dia_no_valido` el item queda `pendiente` (se reintentará y el servidor responderá lo
    mismo). No genera datos incorrectos, pero conviene que una fase futura de móvil trate esos
    resultados como finales (marcar sincronizado/descartar) para no acumular pendientes. El
    servidor ya responde el contrato completo; la app muestra el `motivo` cuando sí procesa.
  - La generación/lectura del QR no cambió (reutiliza `parsearQrContenido` de Fase 5).

## Fase 12 — Sistema de diseño, tema claro/oscuro, scroll e iconos de fecha (completada)

- **Fecha:** 2026-08-26
- **Entregables:**
  - **Sistema de diseño** con la paleta del logo de la Facultad de Ciencias (UABJO):
    primario `#14143C`, primario oscuro `#0A0A28`, secundario `#C0C1D5`, acento `#4A4A8C`.
    Todos los colores migrados de la paleta `slate/emerald` anterior a **tokens semánticos**
    (definidos en `apps/web/src/index.css`, expuestos a Tailwind v4 vía `@theme inline`):
    `bg-bg`, `bg-surface`, `bg-elevated`, `bg-hover`, `border-line`, `text-fg`,
    `text-subtle`, `text-muted`, `bg-primary`, `bg-accent`, estados
    `success/warning/danger/info` y badges `.badge-*`. Sin colores sueltos hardcodeados.
    Detalle completo en `/docs/DISENO.md`.
  - **Modo claro/oscuro**: selector `ThemeToggle` (claro/oscuro/sistema) en la navegación
    (todos los layouts por rol), en el login y en la pantalla de asistencia; persiste en
    `localStorage` (`tutorias-theme`), respeta `prefers-color-scheme` la primera vez y un
    script inline en `index.html` aplica el tema antes de renderizar (sin FOUC). Transición
    suave con la clase `theme-anim`. El fondo de página en modo oscuro es el gris neutro
    `#121218` (no el azul marino), reservando `#14143C`/`#4A4A8C` para navegación/acentos.
  - **Bug de scroll en el historial del alumno corregido**: la causa era el `Modal` sin alto
    acotado (el contenido largo desbordaba al scroll del documento). Se acotó el modal a
    `max-h-[calc(100vh-2rem/4rem)]` con cuerpo `overflow-y-auto` y encabezado fijo, y se dio
    scroll interno propio (`max-h-[50vh]`/`55vh` + `overflow-y-auto`) a los paneles largos.
    **Otras pantallas corregidas con el mismo patrón**: listado de calificaciones
    (`CalificacionesModal`), listado de materias (`MateriasModal`), detalle de respuestas de
    encuestas (`EncuestasPage`) y el historial/auditoría de `HistorialModal`.
  - **Iconos de fecha/hora visibles en ambos modos**: los inputs `date`/`datetime-local`
    (eventos, sesiones, periodos, encuestas, historial, calificaciones) ahora usan
    `color-scheme` + un filtro CSS en modo claro (`::-webkit-calendar-picker-indicator`)
    que tiñe el ícono con el azul institucional; en modo oscuro Chromium lo pinta claro.
    Se revisaron los demás íconos/estados monocromáticos (tabs, filas activas, botones de
    archivo) migrados a tokens con `currentColor`.
  - **Contraste WCAG AA verificado** (ver `/docs/DISENO.md` §5): todas las parejas clave
    ≥ 4.5:1 (mínimo 4.51:1, warning claro; botones primarios 7.9–19.3:1).
- **Pantallas afectadas**: navegación (`layouts.tsx`), login, cambio de contraseña, mi
  cuenta, dashboards (admin/CG/CC/tutor/alumno), carreras, usuarios, alumnos, importación,
  periodos, sesiones (tutor/coordinador/alumno), eventos, asistencia, encuestas (gestión y
  alumno), QR, horas, historial y calificaciones (modales).
- **Decisión de paleta**: en modo oscuro los botones primarios usan el **acento** `#4A4A8C`
  (y hover `#5C5CAA`) en lugar del azul marino `#14143C`, porque sobre el fondo `#121218`
  el marino tendría contraste casi nulo con la superficie; el marino se reserva para la
  navegación. Documentado en `/docs/DISENO.md`.
- **Pendientes:**
  - Los `select` nativos y los pickers de fecha conservan el estilo del navegador
    (controlados por `color-scheme`); no hay un componente de fecha propio, se documentó en
    `/docs/DISENO.md` §4.
  - No hay suite de *screenshot tests* visuales; la verificación se hizo de forma manual en
    ambos modos y por rol. Un test de regresión visual (Playwright snapshot) queda como
    mejora.
  - El chunk del bundle web supera 500 kB (warning de Vite preexistente); el refactor
    visual no lo agravó.

## Fase 11 — Materias por carrera y calificaciones por alumno (completada)

- **Fecha:** 2026-08-26
- **Entregables:**
  - **Modelos**: `Materia` (nombre, carreraId, `nombreMaestroEncargado` informativo, activa;
    única `(carreraId, nombre)` — el mismo nombre en dos carreras son dos registros distintos) y
    `Calificacion` (alumnoId, materiaId, periodoAcademicoId, valor, fecha, registradoPorUserId;
    única `(alumnoId, materiaId, periodoAcademicoId)` — una calificación vigente por
    alumno/materia/periodo, se reemplaza sin duplicar). Migración `20260827045325_fase11_materias_calificaciones`.
  - **Rango de calificaciones**: se eligió **0-100** (hasta 2 decimales). No existía una
    convención previa de calificaciones en el sistema; `horasOtorgadas` es 0-200 y no aplica.
    Documentado en `packages/shared/src/schemas/calificaciones.ts` (`RANGO_CALIFICACION_MIN/MAX`).
  - **Materias** (`/carreras/:carreraId/materias`): listado con búsqueda por nombre y filtro
    por activa (cualquier usuario autenticado puede listar — el Tutor solo las ve y las usa en
    calificaciones); crear/editar/eliminar con `materias.gestionar` (CC acotado a su carrera,
    CG/Admin cualquier carrera). Eliminar está restringido (409) si la materia tiene
    calificaciones (se sugiere desactivar en su lugar). `nombreMaestroEncargado` es un campo
    informativo que no crea usuario ni tiene permisos.
  - **Calificaciones con acceso escalonado** (helper `resolverAccesoCalificaciones`, más
    estricto que el historial: un Tutor SOLO ve/edita a sus tutorados asignados, no a alumnos
    de su misma carrera):
    - Tutor → solo `alumno.tutorUserId === ejecutor.id` (403 en otro).
    - Coordinador de Carrera → cualquier alumno de su carrera (403 en otra).
    - Coordinador General / Admin → cualquier alumno.
    - Alumno → solo lectura de sus propias calificaciones.
  - **Endpoints**: `POST/PATCH /alumnos/:alumnoId/calificaciones` (upsert por
    alumno/materia/periodo, valida que la materia pertenezca a la carrera del alumno con error
    claro 400), `GET /alumnos/:alumnoId/calificaciones` (historial), `GET
    /alumnos/:alumnoId/reporte-calificaciones` (promedio general y por periodo),
    `GET /alumnos/plantilla-importacion-calificaciones` (plantilla con hoja "Materias" de
    referencia; si el ejecutor es CC, solo las de su carrera), `POST /calificaciones/importar`
    (fila a fila sin abortar el lote, permiso de edición validado por alumno de cada fila,
    identificación por `matricula`; devuelve creadas/actualizadas + detalle de errores por
    fila), `GET /calificaciones/exportar` (filtrable por carrera/materia/periodo/matrícula,
    CC forzado a su carrera, Tutor solo sus tutorados, Alumno solo sus propias).
  - **Frontend**: botón "Materias" por carrera en `CarrerasPage` (`MateriasModal`); pestaña
    "Calificaciones" por alumno en `AlumnosPage` (`CalificacionesModal`) con tabla +
    formulario (upsert) y pestaña "Reporte" con promedios por periodo/materia; pestaña
    "Calificaciones" en `ImportacionPage` con importación masiva (plantilla + resultados
    correctos/erróneos) y exportación filtrada. El formulario de calificaciones solo se muestra
    con permiso `calificaciones.editar`; el backend aplica la escalera por alumno (403 si no
    aplica).
  - **Permisos nuevos** en `packages/shared`: `materias.gestionar` (admin, CG, CC),
    `calificaciones.ver` (admin, CG, CC, tutor, alumno), `calificaciones.editar` (admin, CG,
    CC, tutor). El seed los siembra vía `ensureRolesAndPermissions` (idempotente).
  - **Pruebas de integración Fase 11** (19 nuevas; suite total **107/107**): 403 de Tutor con
    alumno ajeno (y con alumno de su misma carrera sin tutoría), CC acotado a su carrera, CG
    edita cualquier carrera, Admin lee cualquier, Alumno lee propias/no ajenas y no escribe,
    400 por materia de otra carrera, upsert sin duplicados, reporte con promedios verificables
    contra la BD, importación mixta sin abortar con motivos (matrícula inexistente, materia de
    otra carrera, valor fuera de rango, sin permiso), exportación .xlsx con matrícula como
    columna y 403 al forzar otra carrera.
- **Decisiones por ambigüedad:**
  - Rango **0-100** (no había convención previa).
  - `POST /alumnos/:alumnoId/calificaciones` es **upsert** por combinación
    alumno/materia/periodo (reemplaza si existe); `PATCH` edita por id de calificación con
    validación de colisión (409 si el nuevo combo ya tiene otra calificación).
  - En el frontend, la edición de una calificación existente reenvía el formulario por el mismo
    POST upsert (no hay borrado de calificaciones en la UI; la restricción única impide
    duplicar).
  - La importación devuelve el detalle de filas correctas/erróneas **en el cuerpo JSON**
    (no se genera un .xlsx de resultado efímero en Redis como la importación de alumnos,
    porque aquí no hay contraseñas que entregar).
  - `nombreMaestroEncargado` es opcional (nulo si se desconoce); es solo informativo.
  - Eliminar materia con calificaciones asociadas devuelve **409** (se prefiere desactivar);
    eliminar una sin calificaciones hace borrado físico.
- **Deuda técnica / pendientes:**
  - No hay UI web de calificaciones para el rol Tutor (el backend lo soporta vía su endpoint);
    la web expone calificaciones desde el perfil del alumno en `AlumnosPage`, accesible para
    admin/CG/CC. Un panel dedicado por tutor (ver calificaciones de sus tutorados) queda como
    mejora de una fase futura.
  - El reporte del alumno usa tablas simples; se puede migrar a un gráfico cuando exista una
    librería de gráficas en el web (los dashboards de Fase 8 usan barras hechas a mano).

## Fase 10 — Distribución móvil y configuración de servidor en tiempo de ejecución (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - **Configuración del servidor en tiempo de ejecución** en `apps/mobile`:
    - Servicio `api-config` (`src/lib/api-config.ts`) que resuelve la URL base del API con
      precedencia: (a) valor guardado por el usuario en `expo-secure-store`, (b) valor por
      defecto embebido en el build vía `EXPO_PUBLIC_API_URL_DEFAULT` (`app.config.ts`),
      (c) si no hay ninguno, la app queda "sin configurar" y fuerza la pantalla de
      configuración.
    - Todas las llamadas HTTP (login, refresh, logout, eventos, roster, sincronización de
      asistencias) leen la URL desde el servicio en cada request; nunca una constante fija.
    - Pantalla `ConfigurarServidorScreen` accesible desde el login ("Configurar servidor")
      y como compuerta obligatoria cuando la app está sin configurar. Requiere un código de
      desbloqueo compilado (`EXPO_PUBLIC_CONFIG_UNLOCK_CODE`) antes de ver/editar la URL;
      botón "Probar conexión" (`GET {url}/health`) y "Guardar".
    - Al cambiar la URL se invalida la sesión (el token pertenecía al servidor anterior) y,
      si hay asistencias pendientes por sincronizar, se muestra una advertencia antes de
      confirmar; la cola local de SQLite no se pierde.
  - **Build de distribución Android**:
    - `eas.json` con perfiles `preview` y `production` (APK instalable directo), sin valores
      de secretos en texto plano (se inyectan desde `.env` local o secretos de EAS).
    - APK release generado y firmado (build local con `expo run:android --variant release`;
      el template firma release con el keystore de debug). Package `com.sistematutorias.mobile`.
    - `.gitignore` ampliado (raíz y móvil) para `*.jks`, `*.keystore`, `credentials.json` y
      `.env`.
  - **Documentación**: `docs/DESPLIEGUE-MOVIL.md` con comandos de build, distribución,
    cambio de servidor paso a paso, código de configuración y respaldo del keystore.
  - **Pruebas manuales en dispositivo físico** (instalación del APK vía adb):
    - Build sin URL por defecto: instalación limpia ⇒ estado "sin configurar" (forzado a la
      pantalla de configuración); código incorrecto rechazado sin mostrar la URL; código
      correcto desbloquea.
    - Cambio de servidor en tiempo de ejecución con el mismo APK: producción
      (`https://api.shuyjhomelab.online`) ⇒ login OK; URL inválida ⇒ login falla; vuelta a
      producción ⇒ login OK.
    - Build final con `EXPO_PUBLIC_API_URL_DEFAULT=https://api.shuyjhomelab.online`:
      instalación limpia ⇒ va directo al login y conecta con producción (login
      `admin@midominio.com` correcto).
  - Tests unitarios del núcleo de configuración (`api-config-core`): normalización,
    validación y precedencia de resolución (15/15 tests de móvil).

- **Deuda técnica / pendientes:**
  - El APK se firmó con el keystore de debug del template de Expo. Para una distribución
    formal hay que generar un keystore de release propio y respaldarlo (procedimiento en
    `docs/DESPLIEGUE-MOVIL.md` §5). Mientras tanto, reinstalar sobre la misma instalación
    funciona solo con el mismo keystore.
  - En Windows el build requiere long paths habilitados y un `ninja` moderno en el CMake del
    SDK (detallado en `docs/DESPLIEGUE-MOVIL.md` §3.1).
  - El build actual restringe `reactNativeArchitectures=arm64-v8a` (los dispositivos del
    parque son arm64); si se necesitan x86/x86_64 habrá que ampliar la lista.
  - No se habilitó tráfico HTTP (cleartext): en producción se usa HTTPS. Si un despliegue
    interno usara `http://`, habría que habilitar `usesCleartextTraffic` (por ejemplo vía
    `expo-build-properties`) o un network security config acotado.
  - El código de desbloqueo del build actual vive en `apps/mobile/.env` (gitignored); si se
    pierde, se redistribuye un build con otro código.

## Fase 9 — Hardening, cifrado en reposo, E2E y despliegue (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - **Hardening del API web** (`apps/api/src/app.ts`):
    - Helmet con CSP solo en producción (`PUBLIC_API_URL` como `connect-src`); en dev se
      desactiva para no romper Vite/HMR.
    - CORS por allowlist configurable (`CORS_ORIGIN`, separado por comas).
    - `express.json({ limit: '256kb' })` y middleware `sanitizar-entrada` que sanea cadenas
      de entrada contra XSS.
    - Rate limiting global por IP en Redis (`global:*`, 1000/15 min por defecto,
      configurable con `GLOBAL_RATE_LIMIT_MAX` / `GLOBAL_RATE_LIMIT_WINDOW_SECONDS`), además
      de los limitadores específicos de `/auth/*` (login/forgot/reset configurables).
    - Cookie de refresh con flag `secure` configurable vía `COOKIE_SECURE` (por defecto
      `true` en producción, `false` en desarrollo).
  - **Cifrado en reposo de campos sensibles**: `src/lib/crypto.ts` (AES-256-GCM con
    `ENCRYPTION_KEY` de 64 hex = 32 bytes, prefijo `enc:v1:`), migración
    `20260816213720_fase9_cifrado` que agrega `HistorialAlumno.descripcionEncriptada`, y
    `historial.service.ts` encripta/desencripta las descripciones de los registros sensibles
    (con fallback `(descifrado no disponible)` si la clave cambia). Test de integración que
    verifica cifrado en reposo y descifrado al leer.
  - **Suite E2E con Playwright** (`apps/web/e2e/app.spec.ts`, 12 tests): login por rol ×5,
    RBAC fuera de alcance ×2 (tutor bloqueado en `/admin`, coordinador bloqueado en
    `/coordinador-general`) y flujo completo ×5 (crear carrera, crear tutor, registrar sesión
    de tutoría, asistencia con QR manual, responder encuesta). Corre contra la pila Docker
    (api:3000 + web:5173) con `reuseExistingServer`. Incluye mejoras de accesibilidad que
    hicieron los campos localizables por etiqueta (LoginPage usa `Campo`; FormularioEncuesta
    añade labels sr-only a preguntas numéricas/texto).
  - **Despliegue en producción**: `apps/api/Dockerfile.prod` y `apps/web/Dockerfile.prod`
    multi-stage; `docker-compose.prod.yml` con Postgres/Redis/MinIO **sin puertos públicos**,
    servicio `migrate` (prisma migrate deploy), API y web públicos (`API_PORT`/`WEB_PORT`),
    variables desde `.env`, healthchecks en todos los servicios y `COOKIE_SECURE` configurable.
    Plantilla de variables en `.env.example` (raíz). Verificado localmente: pila arriba,
    migraciones aplicadas, `/health` ok, bundle web apunta a `PUBLIC_API_URL`.
  - **CI**: job `e2e` en `.github/workflows/ci.yml` que levanta Postgres+Redis como servicios,
    aplica migraciones, siembra datos de prueba, instala Chromium y ejecuta la suite Playwright
    (sube `test-results/` como artefacto en caso de fallo).
  - **Documentación**: `docs/DESPLIEGUE.md` (procedimiento completo, backups `pg_dump`,
    rotación de secretos, HTTPS/CORS/CSP, bootstrap del admin).
  - Suite de integración API: **88/88 tests**.

- **Deuda técnica / pendientes:**
  - No hay E2E automatizado para `apps/mobile` (la app offline-first se valida manualmente
    con el dispositivo).
  - El job E2E del CI no levanta MinIO (los flujos E2E actuales no suben archivos); si se
    agregan flujos con importación/exportación, habrá que añadirlo como servicio.
  - Localmente el E2E acumula datos de prueba en la BD dev (carreras/usuarios/encuestas
    `E2E ...`); no bloquea, pero una limpieza programada mejoraría la reproducibilidad.
  - `db:seed` crea usuarios de prueba; en producción NO debe usarse: se crea el admin con
    `pnpm --filter api bootstrap:admin` (idempotente).
  - En producción real la pila debe quedar detrás de un proxy reverso con TLS; nginx del
    contenedor `web` solo sirve el SPA (el API se expone aparte).

## Fase 8 — Dashboards por rol y reportes (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - `GET /dashboard/global` (Admin/CG/CC acotado a su carrera) con: alumnos por carrera,
    sesiones totales, asistencias, horas brutas y aplicadas (con topes) y avance de encuestas;
    `GET /dashboard/tutor` (resumen de sus tutorados con última sesión y alertas de seguimiento);
    `GET /dashboard/alumno` (horas, últimas sesiones, encuestas pendientes). Reutiliza servicios
    existentes (`calcularHorasAplicadas`, `horasExtracurriculares`, `historialPorAlumno`,
    `encuestasActivas`).
  - Exportaciones Excel (ExcelJS): asistencias por evento, horas por alumno/carrera, sesiones
    de tutoría por carrera y resultados de encuestas — todas con alcance por rol.
  - **PDF por carrera** (pdfkit, alternativa ligera a Puppeteer) con indicadores combinados de
    tutoría, asistencia y socioeconómicos.
  - Frontend: Dashboard Admin/Coordinador General y Coordinador de Carrera (indicadores,
    gráficas de barras y botones de exportación), Dashboard de Tutor (resumen de tutorados con
    alertas) y Dashboard de Alumno (resumen). Se añadió layout con navegación al rol Tutor.
  - Tests de integración Fase 8 (87/87 totales): indicadores verificados contra consultas
    directas a la BD, archivos `.xlsx`/`.pdf` válidos (magic bytes), alcance por rol (CC su
    carrera, tutor 403 en reportes).

## Fase 7 — Encuestas socioeconómicas (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - Modelos `Encuesta` (schemaJson con preguntas opcion_multiple/escala/texto/numerico,
    alcance facultad/carrera, fechas, activa) y `RespuestaEncuesta` con único
    `(encuestaId, alumnoId)`. Migración `20260816200721_fase7`.
  - CRUD de encuestas (`encuestas.gestionar`): **solo Admin y Coordinador General crean**
    encuestas (decisión: el Coordinador de Carrera NO tiene `encuestas.gestionar` por defecto;
    solo ve resultados agregados de su carrera).
  - `GET /encuestas/activas` — encuestas pendientes del alumno (no respondidas).
  - `POST /encuestas/:id/respuestas` — valida dinámicamente el schema (obligatorias + tipos)
    y **409 si el alumno ya respondió** (única `(encuesta, alumno)`).
  - `GET /encuestas/:id/resultados` — agregados por pregunta (distribución/promedio/min/max),
    **sin datos identificables**; `GET /encuestas/:id/resultados/detalle` — respuestas
    individuales **solo Admin/Coordinador General** (403 para otros roles).
  - `GET /encuestas/resultados` — lista de encuestas cuyos resultados ve el usuario (CC acotado
    a su carrera); `GET /indicadores/socioeconomicos?carreraId=&facultad=` — agregados por
    carrera/facultad (CC solo su carrera, decisión estricta documentada).
  - Frontend: constructor visual de encuestas (Admin/CG), resultados con gráficas de barras
    simples y detalle individual (Admin/CG), alumno con encuestas pendientes y formulario
    dinámico que **valida obligatorias antes de enviar**.
  - Tests de integración Fase 7 (78/78 totales): 409 por doble respuesta, resultados sin
    datos identificables, detalle solo Admin/CG, CC restringido a su carrera, validación
    obligatoria/tipos.

## Fase 6 — App móvil offline-first de toma de asistencia (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - App `apps/mobile` (Expo SDK 57 + expo-router) exclusiva para el rol con permiso
    `eventos.tomar_asistencia`: login, eventos, escáner QR y sincronización.
  - **Backend ampliado para la app**: el login devuelve `refreshToken` en el body y
    `/auth/refresh` lo acepta por body/header (la app no maneja cookies); nuevo endpoint
    `GET /eventos/:id/alumnos` (roster con `qrUuid` de los alumnos activos) para resolver
    nombres offline.
  - **Offline-first**: sesión en `expo-secure-store`; SQLite (`expo-sqlite`) cachea eventos y
    roster de alumnos; cada escaneo se persiste de inmediato en `asistencias_pendientes`
    (estado `pendiente | sincronizado | error`, `syncUuid` v4 local) — no se pierde aunque la
    app se cierre.
  - **Escáner** con `expo-camera` (con entrada manual de UUID como respaldo), validación local
    del formato `uuid`/`uuid.firma`, confirmación visual con nombre si el roster está cacheado
    (o el UUID si no), y guardado inmediato.
  - **Indicador** en línea/sin conexión (`@react-native-community/netinfo`) y contador de
    pendientes; pantalla de historial local con reintento y "Sincronizar ahora".
  - **Sincronización**: agrupa pendientes por evento y envía con
    `POST /eventos/:id/asistencias/batch`; `creado` y `ya_existente` marcan `sincronizado`
    (éxito idempotente, sin duplicados); `error` guarda el motivo; fallo de red marca
    reintentable. Lógica de cola en `src/lib/sync.ts` (pura e inyectable).
  - **Pruebas**: 9 tests unitarios (cola/sincronización + parseo QR) con Vitest, sin UI.
  - Verificado en **dispositivo físico Android** (Xiaomi vía adb): Expo Go instalado
    automáticamente, bundle servido y cargado sin errores de JS; `adb reverse` para Metro y API.
  - **Mejoras posteriores**: botón **"Cerrar sesión"** en la pantalla principal (para cambiar
    de usuario en un dispositivo compartido; revoca el refresh token en el servidor y limpia
    SecureStore); el **login rechaza a usuarios sin el permiso `eventos.tomar_asistencia`**
    (no se guarda ninguna sesión si falta el permiso). El endpoint `POST /auth/logout` ahora
    también acepta el refresh token por body (la app no maneja cookies), con test incluido.

## Fase 5 — Eventos, QR y asistencia con idempotencia (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - Modelos `Evento` (tipo deportivo/academico/cultural, carreraId nullable, horasOtorgadas,
    activo, creadoPor) y `AsistenciaEvento` (fechaHoraLocal del cliente, fechaHoraServidor,
    origen online/sync_offline, syncUuid) con índice único `(eventoId, alumnoId, syncUuid)`;
    más el modelo `Configuracion` para topes de horas. Migración `20260816175245_fase5`.
  - CRUD de eventos (`/eventos`): Admin/Coordinador General para cualquier carrera o facultad
    completa; Coordinador de Carrera solo para su carrera (403 en otra o facultad completa).
  - `GET /eventos/qr/:alumnoId`: genera el PNG del QR codificando el `qrUuid` firmado
    (HMAC, formato `uuid.firma`); autorización contextual (alumno propio, Admin/CG, CC,
    tutor asignado).
  - Asistencia (`eventos.tomar_asistencia`): `POST /eventos/:id/asistencias` y
    `POST /eventos/:id/asistencias/batch` (para sync masivo del móvil). Idempotencia real por
    `syncUuid` (índice único + chequeo `(evento, alumno)`), respuestas
    `creado | ya_existente | error con motivo` por item sin abortar el lote.
  - `GET /alumnos/:id/horas-extracurriculares`: suma por tipo con topes configurables
    (`GET/PUT /configuracion/topes-horas`, Admin), aplica el tope por categoría y devuelve
    total aplicado.
  - Frontend: pantalla de eventos (CRUD) para Admin/CG/CC, carnet QR del alumno (ver/descargar),
    registro manual de asistencia vía input de QR (rol con `eventos.tomar_asistencia`), y vista
    de horas extracurriculares del alumno desglosada por tipo.
  - Tests de integración Fase 5 (67/67 totales): idempotencia de syncUuid, batch mixto sin
    abortar, permiso aislado `eventos.tomar_asistencia` (403 fuera de eventos/asistencia),
    horas con tope, QR con 403 para tutor ajeno, alcance CC en eventos y topes solo Admin.

## Fase 4 — Historial del alumno y confidencialidad psicológica (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - Modelos `HistorialAlumno` (tipo academico/psicologico/conducta/otro,
    nivelConfidencialidad normal/alto, registradoPor) y `HistorialAccesoLog`
    (accion ver/crear/editar) + migración `20260816170755_fase4`.
  - Regla de confidencialidad a nivel de servicio: un registro es _sensible_ si es tipo
    `psicologico` o `nivelConfidencialidad=alto`; solo lo ven/editan Admin, Coordinador
    General, el Coordinador de la carrera del alumno y el Tutor actualmente asignado.
    Cualquier otro (incluido otro tutor) recibe **403**.
  - **Log de auditoría automático** (servicio, no frontend): cada lectura de un registro
    sensible crea una entrada `ver` (no se deduplica); crear/editar sensibles registran
    `crear`/`editar`.
  - Historial normal (académico/conducta/otro): accesible a cualquier tutor o coordinador
    de la misma carrera (y al propio alumno para lectura), **sin** generar log de auditoría.
  - Endpoints: `GET /alumnos/:alumnoId/historial` (listado por tipo), `GET /historial/:id`,
    `POST/PATCH/DELETE /historial`, y `GET /alumnos/:alumnoId/historial/auditoria`
    (permiso `historial.auditar`, solo Admin/Coordinador General).
  - Frontend: sección "Historial" en la página de Alumnos (`HistorialModal`) con pestañas
    por tipo —la pestaña Psicológico solo aparece si el usuario tiene `historial.ver_psicologico`
    y muestra el aviso de que el acceso queda registrado—, alta de registros y vista de
    auditoría de accesos (Admin/Coordinador General).
  - Tests de integración Fase 4 (59/59 totales): 403 para tutor no asignado en psicológico,
    tutor asignado lee y genera 2 entradas de log (sin deduplicar), registro normal visible
    sin log, auditoría solo Admin/CG, y escritura de sensibles restringida.

## Fase 3 — Registro y seguimiento de sesiones de tutoría (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - Modelo `SesionTutoria` (fecha, modalidad presencial/virtual, motivo, notas,
    planSeguimiento, proximaCitaFecha) + migración `20260816062513_fase3`.
  - CRUD de sesiones (`/sesiones`): un Tutor solo crea/edita/elimina sesiones de sus
    alumnos asignados (403 si el alumno no le pertenece); Coordinador de Carrera ve (no
    edita) las sesiones de su carrera; Admin/Coordinador General ven todo. Listado paginado
    con filtros (alumno, tutor, carrera, rango de fechas).
  - `GET /alumnos/sin-sesion?dias=N` — alumnos activos con tutor asignado sin sesión en el
    umbral, por carrera (CC acotado a la suya).
  - `GET /alumnos/:alumnoId/sesiones` — historial paginado y ordenado por fecha, con
    autorización contextual (el propio alumno, su tutor asignado, CC de su carrera, Admin/CG).
  - `GET /sesiones/resumen-por-tutor` — totales de sesiones por tutor (para el tablero de CC).
  - `/auth/me` y login ahora incluyen `alumnoId` (para que el alumno consulte su historial).
  - Frontend: vista de Tutor (lista de sus alumnos, registro de sesión con `SesionForm` y
    línea de tiempo por alumno), tablero de Coordinador de Carrera (alumnos sin sesión
    reciente + totales por tutor, también visible para Admin/Coordinador General) y vista de
    Alumno (línea de tiempo de sus propias sesiones, solo lectura).
  - Pruebas: tests de integración Supertest Fase 3 (403 tutor ajeno, umbral de sin-sesión,
    historial por rol, permisos de edición) y **prueba de componente** de `SesionForm`
    (validación de campos obligatorios) con Vitest + Testing Library.

## Fase 2 — Gestión de usuarios, carreras, periodos e importación (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - **Carreras**: CRUD completo (crear/editar/desactivar/reactivar) para Admin/Coordinador
    General; listado/detalle para todos los roles autenticados con datos limitados por rol
    (Coordinador de Carrera solo ve su carrera). Endpoint dedicado de coordinador de carrera:
    se rechaza asignar un segundo coordinador sin remover al primero (409).
  - **Usuarios**: listado paginado con filtros (carrera, rol, estado) y búsqueda
    (nombre/matrícula/email); alta y edición con roles y carrera. Coordinador de Carrera solo
    crea/edita tutores y alumnos de su propia carrera (403 fuera de alcance, validado en backend).
  - **Alumnos**: `PATCH /alumnos/:id` (permiso `alumnos.editar`, Tutor recibe 403), edición de
    datos con `semestre` solo editable por Admin con flag explícito; endpoint dedicado de
    asignación de tutor validando misma carrera; `qrUuid` expuesto en el perfil.
  - **Periodos académicos**: modelo `PeriodoAcademico`, CRUD (Admin/Coordinador General),
    `POST /periodos/:id/activar` con avance automático de semestre idempotente
    (`avanceSemestreEjecutado`) que cierra el periodo activo anterior y devuelve el conteo
    actualizado. Job diario con `node-cron` (00:05, desactivable con
    `PERIODOS_AUTO_ACTIVACION_ENABLED=false`).
  - **Importación/exportación masiva**: plantilla `.xlsx`, `POST /alumnos/importar` (xlsx/csv,
    transacción por fila, resumen de creados/errores, contraseña temporal por alumno y
    `debeCambiarPassword`), resultado `.xlsx` descargable con credenciales (efímero en Redis),
    y `GET /alumnos/exportar` (reporte sin contraseñas). Permisos `alumnos.importar`/`alumnos.exportar`
    con acotamiento por carrera.
  - **Contraseñas**: `PATCH /auth/password` con política (8+, mayúscula y número);
    `POST /usuarios/:id/restablecer-password` con permiso `usuarios.restablecer_password`,
    acotamiento por carrera para Coordinador de Carrera, revocación de refresh tokens en Redis,
    registro en `password_reset_log` y devolución de la contraseña temporal.
  - **Frontend web**: layouts por rol (Admin, Coordinador General, Coordinador de Carrera) con
    páginas de Carreras, Usuarios, Alumnos, Importar/Exportar, Periodos y Mi cuenta; formularios
    con React Hook Form + Zod; modales de confirmación de activación de periodo (mostrando
    alumnos afectados) y de contraseña temporal; manejo de errores 400/403 en UI.
  - Tests de integración Fase 2 (40/40 totales, incluidos 19 de Fase 1): alcance por carrera,
    coordinador único, avance de semestre idempotente, importación mixta, restablecimiento de
    contraseña y 403 fuera de alcance.

## Fase 1 — Esquema de datos + Auth + RBAC (completada)

- **Fecha:** 2026-08-16
- **Entregables:**
  - Esquema Prisma completo: `User` (con `debeCambiarPassword`), `Role`, `Permission`
    (único por `recurso+accion`), `RolePermission` y `UserRole` (N:M, multi-rol),
    `Carrera`, `Alumno` (matrícula única, `qrUuid` único) y `Tutor`.
  - Migración inicial `20260816044742_init` (`prisma migrate dev`).
  - Autenticación JWT: `POST /auth/login` (access 15 min + refresh 7 días en cookie httpOnly),
    `POST /auth/refresh` (rotación con whitelist en Redis), `POST /auth/logout` (revocación),
    `POST /auth/forgot-password` / `POST /auth/reset-password` (correo simulado en dev),
    `PATCH /auth/password` (cambio de contraseña propia, limpia `debeCambiarPassword`),
    `GET /auth/me`.
  - RBAC declarativo: middleware `requirePermission('recurso.accion')` resuelve permisos
    desde los roles del usuario (DB), con 403 si no los tiene. Catálogo de permisos y
    asignaciones por rol en `packages/shared` (`PERMISOS_POR_ROL`).
  - Rate limiting por IP con Redis en `/auth/*` (login 10/15min, forgot/reset 5/15min),
    configurable por env.
  - Seed idempotente (`prisma/seed.ts` + `prisma/seed-base.ts`): 6 roles, catálogo completo
    de permisos, 2 carreras con coordinador, 2 tutores (uno con rol extra `tomador_asistencia`),
    3 alumnos y 10 usuarios de prueba con contraseña `Test1234!`.
  - Bootstrap del Administrador inicial (`scripts/bootstrap-admin.ts`, idempotente): contraseña
    aleatoria ≥16 chars, `debeCambiarPassword = true`, respaldo en `docs/CREDENCIALES-INICIALES.md`
    (gitignored) y advertencia por consola.
  - Endpoint protegido de prueba: `GET /carreras` (`carreras.ver`) y stub `POST /carreras`
    (`carreras.crear`, responde 501 hasta Fase 2).
  - Frontend web: pantalla de login real (React Hook Form + Zod), sesión con access token en
    memoria + refresh transparente ante 401 (cookie httpOnly), flujo forzado de cambio de
    contraseña, dashboards placeholder por rol (`/admin`, `/coordinador-general`,
    `/coordinador-carrera`, `/tutor`, `/alumno`, `/asistencia`) y componentes reutilizables
    `RequireAuth` / `RequirePermission`.
  - Tests de integración Supertest (19/19): login, `/auth/me`, rotación de refresh,
    invalidación por logout, RBAC 403/501, recuperación de contraseña y cambio de contraseña.
  - `apps/web` contenedorizada (nginx sirviendo el build de Vite con fallback SPA) e integrada a
    `docker-compose.yml` como servicio `web` (puerto 5173): `docker compose up -d` levanta toda
    la pila, incluida la interfaz web en `http://localhost:5173`. El API publica su CORS para
    `http://localhost:5173` y `http://127.0.0.1:5173`.

## Fase 0 — Fundamentos y entorno (completada)

- **Fecha:** 2026-08-15
- **Entregables:**
  - Monorepo pnpm workspaces: `apps/api`, `apps/web`, `apps/mobile`, `packages/shared`.
  - `packages/shared` con estructura `types/`, `schemas/`, `constants/`.
  - `apps/api`: Express + TypeScript estricto + Prisma (PostgreSQL) con `GET /health`.
  - `apps/web`: React + TypeScript + Vite + Tailwind CSS v4.
  - `apps/mobile`: Expo SDK 57 (React Native + TypeScript, expo-router) con pantalla de bienvenida.
  - `docker-compose.yml`: postgres:16, redis:7, minio y servicio `api` con build local.
  - ESLint + Prettier compartidos en la raíz.
  - GitHub Actions `.github/workflows/ci.yml`: `pnpm install`, `pnpm lint`, `pnpm build`.

## Fases pendientes

Con la Fase 13 quedan completadas las Fases 0 a 13 del proyecto (incluida la distribución
móvil, materias/calificaciones, el rediseño de la interfaz con sistema de diseño y los eventos
recurrentes con una asistencia por día). La deuda técnica acumulada se documenta al final de
las secciones de Fase 9, Fase 10, Fase 11, Fase 12 y Fase 13.
