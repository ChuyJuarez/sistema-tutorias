# Estado del Proyecto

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

Con la Fase 9 (final) quedan completadas las Fases 0 a 9 del proyecto. La deuda técnica
acumulada se documenta al final de la sección de Fase 9.
