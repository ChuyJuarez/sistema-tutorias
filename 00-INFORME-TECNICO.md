# Sistema Integral de Tutorías Universitarias — Informe Técnico y Hoja de Ruta

## 1. Resumen ejecutivo

Se especifica un sistema web + móvil para gestión de tutorías universitarias a nivel facultad, multi-carrera, con:

- 6 roles: Administrador, Coordinador General de Tutorías, Coordinador de Carrera, Tutor, Alumno, Tomador de Asistencia (rol restringido).
- Catálogo de Carreras, con Tutores/Coordinadores/Alumnos vinculados a una carrera.
- Historial por alumno (incluye atención psicológica, con control de confidencialidad reforzado).
- Módulo de horas extracurriculares: eventos deportivos/académicos/culturales, asistencia por QR único por alumno, app móvil offline-first con sincronización diferida.
- Encuestas socioeconómicas configurables, con agregación por alumno, carrera y facultad.
- Gestión de periodos académicos (semestres) con fecha de inicio/fin, y avance automático del semestre de cada alumno al iniciar un nuevo periodo (sin semestre fijo global editado a mano por alumno).
- Edición de datos del alumno restringida a Coordinador de Carrera (su carrera) y Coordinador General.
- Importación y exportación masiva de alumnos (alta desde archivo con creación automática de usuario/contraseña; exportación para reportes).
- Autogestión de contraseña para todos los usuarios, más restablecimiento de contraseña por parte de Coordinador de Carrera/Coordinador General sobre los usuarios a su cargo.
- Creación automática de un usuario Administrador inicial al desplegar el sistema por primera vez, con sus credenciales respaldadas en un archivo local seguro.
- Dashboards y reportes por rol.

El proyecto se construye en **fases independientes y verificables**, cada una con su propio prompt listo para pegar a una IA generadora de código (Claude Code, Cursor, etc.), de forma que el flujo de trabajo humano sea: `pegar prompt de fase → revisar/probar → aprobar → siguiente fase`.

> Nota: ya existe trabajo previo (Fase 0/1 de un proyecto anterior) con backend Node/Express/Prisma/PostgreSQL/Redis/MinIO y frontend React/TS/Vite, incluyendo esquema Prisma y autenticación JWT completa. Esta hoja de ruta lo retoma como base de la Fase 1 y lo extiende al alcance completo descrito arriba.

---

## 2. Arquitectura general

```
                        ┌─────────────────────┐
                        │      Facultad        │
                        └──────────┬───────────┘
                                   │
                ┌──────────────────┼──────────────────┐
                │                  │                  │
        Frontend Web        Backend API          App Móvil
     (React + TS + Vite)  (Node + Express +    (React Native/Expo)
                            TypeScript + Prisma)  offline-first
                                   │
                 ┌─────────────────┼─────────────────┐
                 │                 │                 │
            PostgreSQL          Redis             MinIO (S3)
          (datos relacionales) (sesiones/colas)  (evidencias, QR,
                                                   archivos encuesta)
```

**Monorepo** con 3 paquetes: `apps/api`, `apps/web`, `apps/mobile`, y `packages/shared` (tipos TS, esquemas Zod, constantes de roles/permisos compartidas entre los 3).

**Comunicación**: REST + JSON (OpenAPI documentado); WebSocket opcional para notificaciones en vivo (fase avanzada, no crítica).

---

## 3. Stack tecnológico

| Capa | Tecnología | Justificación |
|---|---|---|
| Backend | Node.js 20 + TypeScript + Express | Ya usado en el proyecto base, tipado fuerte, ecosistema maduro |
| ORM/DB | Prisma + PostgreSQL 16 | Migraciones versionadas, relaciones complejas (roles, carreras, historiales) |
| Cache/colas | Redis | Rate limiting, sesiones, cola de sincronización de asistencias offline |
| Almacenamiento de archivos | MinIO (S3-compatible) | QR generados, evidencias de encuestas, adjuntos de historial |
| Auth | JWT (access + refresh) + bcrypt | Ya implementado en base; se extiende con RBAC granular |
| Validación | Zod | Compartido entre backend y frontend vía `packages/shared` |
| Frontend web | React 18 + TypeScript + Vite + TanStack Query + React Hook Form | SPA por rol con dashboards distintos |
| UI | Tailwind CSS + shadcn/ui | Velocidad de desarrollo, accesible |
| App móvil | React Native (Expo) | Un solo código para Android/iOS, soporte offline maduro |
| Almacenamiento offline móvil | SQLite (expo-sqlite) + cola de sincronización propia | No requiere backend en tiempo real; sync diferida y simple de auditar |
| Generación/lectura QR | `qrcode` (backend), `expo-camera` + `expo-barcode-scanner` o `vision-camera-code-scanner` (móvil) | Estándar de facto |
| Reportes/exportables | ExcelJS / Puppeteer (PDF) | Exportar asistencias, encuestas, historial agregado |
| Importación masiva | ExcelJS / `csv-parse` | Leer plantillas .xlsx/.csv de alta masiva de alumnos |
| Generación de contraseñas seguras | `crypto` nativo de Node (o `nanoid`) | Contraseñas temporales aleatorias para alta masiva y bootstrap de Admin |
| Testing | Vitest/Jest (unit), Supertest (API), Playwright (E2E web) | Cobertura en cada fase |
| Infraestructura dev | Docker Compose (Postgres, Redis, MinIO, API, Web) | Entorno reproducible desde Fase 0 |
| CI | GitHub Actions | Lint + test + build en cada PR/fase |

---

## 4. Modelo de roles y permisos (RBAC)

| Rol | Alcance | Permisos clave |
|---|---|---|
| **Administrador** | Toda la facultad | CRUD total: usuarios, carreras, roles, configuración de encuestas, eventos, reportes globales |
| **Coordinador General de Tutorías** | Toda la facultad (1 único usuario activo) | Ve y gestiona todas las carreras, asigna coordinadores de carrera, reportes globales, aprueba encuestas socioeconómicas a nivel facultad, edita datos de cualquier alumno, importa/exporta alumnos de cualquier carrera, gestiona periodos académicos (semestres) y dispara/programa el avance de semestre, restablece contraseñas de cualquier usuario |
| **Coordinador de Carrera** | Su carrera únicamente | Gestiona tutores y alumnos de su carrera, asigna tutorías, ve historial e indicadores de su carrera, gestiona eventos de su carrera, **edita datos de los alumnos de su carrera**, **importa/exporta la lista de alumnos de su carrera** (con creación automática de usuario y contraseña al importar), **restablece la contraseña de tutores y alumnos de su carrera** |
| **Tutor** | Sus alumnos asignados | Registra sesiones de tutoría, consulta historial académico/psicológico de sus tutorados (según nivel de confidencialidad), registra asistencia a eventos si también tiene ese sub-rol |
| **Alumno** | Su propio perfil | Ve su historial, horas extracurriculares acumuladas, responde encuestas socioeconómicas, ve su QR personal |
| **Tomador de Asistencia** | Solo eventos deportivos/académicos/culturales | Único permiso: escanear QR y registrar asistencia a esos 3 tipos de evento; sin acceso a historial, notas ni datos socioeconómicos |

Reglas de diseño:
- **Edición de datos personales/académicos del alumno** (nombre, matrícula, semestre manual excepcional, carrera, tutor asignado, estado activo/inactivo): permiso `alumnos.editar`, otorgado únicamente a Coordinador de Carrera (acotado a su carrera) y Coordinador General. El Tutor solo tiene lectura del perfil de sus alumnos asignados; el Administrador conserva `alumnos.editar` como parte de su superrol de configuración técnica, pero el flujo operativo normal recae en los coordinadores.
- **Gestión de contraseñas**: todo usuario autenticado puede cambiar su propia contraseña (`auth.cambiar_password_propia`, implícito para cualquier rol). El permiso `usuarios.restablecer_password` para restablecer la contraseña de otros se otorga a Administrador (cualquier usuario), Coordinador General (cualquier usuario) y Coordinador de Carrera (solo tutores y alumnos de su propia carrera).
- RBAC declarativo con tabla `permissions` + `role_permissions`, no hardcodeado en el código, para poder ajustar permisos sin desplegar.
- El módulo de **historial psicológico** tiene un nivel de confidencialidad adicional: solo Administrador, Coordinador General, Coordinador de Carrera del alumno y el Tutor asignado pueden leerlo; se registra un **log de auditoría** de cada acceso (quién, cuándo, qué registro).
- El rol "Tomador de Asistencia" puede ser una cuenta independiente o un permiso adicional sobre cualquier otro rol (recomendado: permiso adicional `can_take_attendance`, para no multiplicar roles).

---

## 5. Modelo de datos (entidades principales)

- `users` (id, email, password_hash, nombre, activo, ...)
- `roles`, `permissions`, `role_permissions`, `user_roles`
- `carreras` (id, nombre, facultad, coordinador_id)
- `periodos_academicos` (id, nombre [ej. "2026-B"], fecha_inicio, fecha_fin, estado [planeado|activo|cerrado], avance_semestre_ejecutado boolean)
- `alumnos` (user_id, carrera_id, matrícula, semestre [se incrementa automáticamente por periodo, no es editable libremente], tutor_id, qr_code_uuid, estado [activo|baja|egresado])
- `password_reset_log` (id, user_id_objetivo, user_id_ejecutor, fecha) — auditoría de restablecimientos hechos por coordinadores
- `tutores` (user_id, carrera_id)
- `sesiones_tutoria` (id, alumno_id, tutor_id, fecha, motivo, notas, seguimiento)
- `historial_alumno` (id, alumno_id, tipo [académico|psicológico|conducta], fecha, descripción, registrado_por, nivel_confidencialidad)
- `historial_acceso_log` (id, historial_id, user_id, fecha, acción)
- `eventos` (id, nombre, tipo [deportivo|académico|cultural], carrera_id nullable [facultad completa si null], fecha_inicio, fecha_fin, horas_otorgadas)
- `asistencias_evento` (id, evento_id, alumno_id, fecha_hora, registrado_por, origen [online|sync_offline], sync_uuid único para idempotencia)
- `horas_extracurriculares` (vista/consulta calculada: suma de `asistencias_evento.horas_otorgadas` por alumno)
- `encuestas` (id, titulo, descripcion, schema_json [preguntas dinámicas], activa, fecha_inicio, fecha_fin, alcance [facultad|carrera])
- `respuestas_encuesta` (id, encuesta_id, alumno_id, respuestas_json, fecha)
- `indicadores_socioeconomicos` (vistas agregadas por carrera/facultad, generadas a partir de `respuestas_encuesta`)

El esquema completo (Prisma) se genera en la Fase 1 con este informe como referencia.

---

## 6. Especificación de módulos

### 6.1 Autenticación y usuarios
JWT access (15 min) + refresh (7 días) con rotación, bcrypt, rate limiting por IP, recuperación de contraseña por correo, RBAC vía middleware `requirePermission('nombre.permiso')`.

**Bootstrap del Administrador inicial**: al ejecutar por primera vez el script de arranque/seed en un ambiente sin ningún usuario Administrador existente, el sistema debe:
1. Generar automáticamente una contraseña aleatoria segura (mínimo 16 caracteres, alta entropía).
2. Crear el usuario Administrador con esa contraseña (hasheada con bcrypt en la base de datos, nunca en texto plano).
3. Guardar las credenciales (correo + contraseña en texto plano, solo esta vez) en un archivo local **fuera del control de versiones** (ej. `docs/CREDENCIALES-INICIALES.md`, incluido en `.gitignore`), y mostrarlas también una única vez por consola al finalizar el script, con una advertencia clara de que deben guardarse en un lugar seguro y que la contraseña debe cambiarse en el primer inicio de sesión.
4. Forzar el cambio de contraseña obligatorio en el primer login de ese usuario (`debe_cambiar_password = true`).
5. Si el script se vuelve a ejecutar y ya existe un Administrador, no debe crear uno nuevo ni sobrescribir credenciales.

**Autogestión y restablecimiento de contraseña**:
- `PATCH /auth/password` — cualquier usuario autenticado cambia su propia contraseña (requiere contraseña actual).
- `POST /usuarios/:id/restablecer-password` — genera una nueva contraseña temporal aleatoria (o permite definirla) para el usuario objetivo; requiere permiso `usuarios.restablecer_password` y, si quien ejecuta es Coordinador de Carrera, valida que el usuario objetivo pertenezca a su carrera. Marca `debe_cambiar_password = true` sobre el usuario objetivo y registra la acción en `password_reset_log`.

### 6.2 Carreras, alumnos y periodos académicos
CRUD de carreras (solo Admin/Coordinador General). Asignación de coordinador de carrera (1 por carrera), tutores y alumnos a carrera. Reglas de negocio: un alumno pertenece a una sola carrera; un tutor puede pertenecer a una carrera y tener alumnos de esa carrera únicamente (configurable si se requiere excepción).

**Edición de datos del alumno**: solo Coordinador de Carrera (su carrera) y Coordinador General pueden editar los datos de un alumno (endpoint protegido con `alumnos.editar`); el Tutor tiene acceso de solo lectura al perfil de sus tutorados.

**Periodos académicos y avance automático de semestre**: se gestiona un catálogo de `periodos_academicos` (Admin/Coordinador General definen fecha de inicio y fin, ej. un semestre calendario). Al activarse un nuevo periodo (manualmente por el Coordinador General/Admin, o automáticamente vía tarea programada en la fecha de inicio configurada), el sistema ejecuta un proceso de **avance de semestre**: incrementa en 1 el campo `semestre` de todos los alumnos activos que ya cursaron el periodo anterior completo, sin requerir edición manual alumno por alumno. El proceso es idempotente (`avance_semestre_ejecutado`) para evitar duplicar el incremento si se dispara más de una vez sobre el mismo periodo. Alumnos marcados como `baja` o `egresado` quedan excluidos del avance automático.

**Importación y exportación masiva de alumnos**:
- Importación (Coordinador de Carrera para su carrera, Coordinador General para cualquiera): sube un archivo `.xlsx`/`.csv` con una plantilla definida (nombre, apellidos, correo, matrícula, semestre inicial, carrera). El sistema valida cada fila, crea el `User` y el `Alumno` correspondientes, genera una contraseña temporal aleatoria por alumno (`debe_cambiar_password = true`), y al finalizar devuelve/genera un archivo de resultado con matrícula, correo y contraseña temporal asignada a cada alumno creado (para que el coordinador se lo entregue), además de un listado de filas que fallaron con el motivo.
- Exportación: genera un `.xlsx` con la lista de alumnos (filtrable por carrera, semestre, estado) para fines de reporte, sin incluir contraseñas.

### 6.3 Tutorías
Alta de sesiones de tutoría por el tutor (fecha, tema, notas, plan de seguimiento, próxima cita). El coordinador de carrera ve el avance de todos los tutores de su carrera. Alertas simples cuando un alumno lleva X tiempo sin sesión.

### 6.4 Historial de asistencia psicológica
Registro por profesional autorizado (tutor con formación, o rol adicional "psicólogo" si se requiere — puede añadirse como permiso extra sobre `tutor`). Campos con nivel de confidencialidad; acceso auditado (ver sección 4). Nunca expuesto en reportes agregados con datos identificables fuera de los roles autorizados.

### 6.5 Eventos y horas extracurriculares + QR
- Cada alumno tiene un **QR único e inmutable** (UUID firmado, generado una vez, se puede regenerar solo por Admin en caso de pérdida/compromiso).
- Backend expone endpoint para generar/consultar el QR (imagen PNG servida desde MinIO o generada on-the-fly).
- Registro de asistencia: `POST /eventos/:id/asistencias` con `alumno_qr_uuid`, `sync_uuid` (idempotencia — clave para evitar duplicados cuando el móvil sincroniza), `fecha_hora_local` (capturada en el dispositivo, no en el servidor, para reflejar la hora real del evento aunque se sincronice después).
- Cálculo de horas extracurriculares: suma configurable por tipo de evento y puede tener topes por categoría (ej. máximo X horas deportivas cuentan para el total, configurable por Admin).

### 6.6 App móvil offline-first (fase de app nativa)
- Rol restringido "Tomador de Asistencia" inicia sesión una vez con conexión; el token y la lista de eventos asignados del día se cachean localmente.
- Escaneo de QR funciona 100% offline: valida formato local (firma del UUID) y guarda el registro en SQLite local con `sync_uuid` generado en el dispositivo (evita duplicados) y estado `pendiente`.
- Al recuperar conexión, un proceso de sincronización en background (o al abrir la app) envía todos los registros `pendiente` en lote al backend, que los marca `sincronizado` y responde con conflictos (ej. alumno ya registrado por otro dispositivo) sin perder datos — se guarda todo, la deduplicación ocurre en servidor por `sync_uuid` + `alumno_id` + `evento_id`.
- Esta app se especifica en esta hoja de ruta pero se implementa en su propia fase (Fase 6), después de que el backend de eventos/QR (Fase 5) esté probado.

### 6.7 Encuestas socioeconómicas
- Constructor de encuestas dinámico (Admin/Coordinador General): preguntas de distintos tipos (opción múltiple, escala, texto, numérico) guardadas como JSON Schema.
- El alumno la responde una sola vez por periodo activo (o según configuración de recurrencia, ej. anual).
- Agregación automática: promedios/distribuciones por carrera y por facultad, sin exponer respuestas individuales fuera de Admin/Coordinador General.

### 6.8 Dashboards y reportes
Por rol: Admin/Coordinador General ven indicadores globales; Coordinador de Carrera ve su carrera; Tutor ve sus alumnos; Alumno ve su propio progreso. Exportables a Excel/PDF.

---

## 7. Seguridad y privacidad

- Datos sensibles (historial psicológico, socioeconómico) cifrados en reposo a nivel de columna donde sea razonable, y siempre con control de acceso + auditoría.
- HTTPS obligatorio, cabeceras de seguridad (helmet), CORS restringido, rate limiting.
- Principio de mínimo privilegio en RBAC; el rol de asistencia jamás recibe scopes de historial.
- Los QR no deben contener datos personales, solo un identificador opaco firmado.

---

## 8. Hoja de ruta por fases

| Fase | Nombre | Depende de | Entregable clave |
|---|---|---|---|
| 0 | Fundamentos y entorno | — | Monorepo, Docker Compose, CI, AGENTS.md aplicado |
| 1 | Esquema de datos + Auth + RBAC | 0 | Prisma completo, login/JWT, roles y permisos seed, **bootstrap automático de Admin inicial con respaldo de credenciales** |
| 2 | Gestión de usuarios y carreras | 1 | CRUD Admin de carreras/usuarios, asignaciones, **periodos académicos y avance automático de semestre**, **edición de alumno restringida a coordinadores**, **importación/exportación masiva de alumnos**, **autogestión y restablecimiento de contraseña** |
| 3 | Módulo de tutorías | 2 | Sesiones de tutoría, seguimiento, vistas por rol |
| 4 | Historial (académico + psicológico) | 3 | Historial con confidencialidad y auditoría |
| 5 | Eventos + QR + asistencia (backend) | 2 | Generación de QR, API de asistencia con idempotencia, cálculo de horas |
| 6 | App móvil offline-first | 5 | App Expo con escaneo QR, cola local, sincronización |
| 7 | Encuestas socioeconómicas | 2 | Constructor de encuestas, respuestas, agregados |
| 8 | Dashboards y reportes | 3,5,7 | Vistas por rol, exportables |
| 9 | Seguridad, pruebas E2E y despliegue | todas | Hardening, CI/CD, documentación final |

Las fases 5 y 7 pueden trabajarse en paralelo con la 3/4 si hay dos frentes de desarrollo, ya que ambas solo dependen de la Fase 2.

---

## 9. Cómo usar los prompts de fase

Cada fase en `PROMPTS-POR-FASE.md` es un **prompt autocontenido**: incluye contexto, alcance exacto, restricciones y criterios de aceptación. El flujo recomendado:

1. Asegúrate de que `AGENTS.md` esté en la raíz del repo (la IA lo lee automáticamente en Claude Code/Cursor).
2. Copia y pega el prompt completo de la fase correspondiente.
3. Cuando la IA termine, ejecuta las pruebas indicadas en "Criterios de aceptación" de ese prompt.
4. Si todo pasa, haz commit, y pega el prompt de la siguiente fase en una conversación nueva (contexto limpio) referenciando que la fase anterior ya está implementada.
5. Si algo falla, pide directamente a la IA que corrija ese punto específico antes de avanzar de fase.

## 10. Siguientes pasos inmediatos

1. Crear el repositorio y pegar `AGENTS.md` en la raíz.
2. Ejecutar el prompt de **Fase 0**.
3. Verificar que `docker compose up` levanta Postgres, Redis y MinIO sin errores.
4. Continuar con Fase 1.
