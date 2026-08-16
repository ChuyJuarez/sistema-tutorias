# AGENTS.md — Sistema de Tutorías Universitarias

Este archivo define cómo debe trabajar cualquier IA generadora de código (Claude Code, Cursor, etc.) en este repositorio. Léelo por completo antes de implementar cualquier fase.

## 1. Descripción del proyecto

Sistema web + móvil para gestión de tutorías de una facultad universitaria con varias carreras. Roles: Administrador, Coordinador General de Tutorías, Coordinador de Carrera, Tutor, Alumno, Tomador de Asistencia. Módulos: usuarios/carreras, tutorías, historial (académico y psicológico con confidencialidad), eventos + asistencia por QR + horas extracurriculares, app móvil offline-first, encuestas socioeconómicas, dashboards/reportes.

El detalle completo de arquitectura y modelo de datos está en `00-INFORME-TECNICO.md`. Este `AGENTS.md` es el contrato de **cómo trabajar**, no el de **qué construir** (eso lo da el prompt de cada fase).

## 2. Estructura del monorepo

```
/apps
  /api      -> Node.js + TypeScript + Express + Prisma (backend)
  /web      -> React + TypeScript + Vite (panel web por rol)
  /mobile   -> React Native + Expo (app de asistencia offline-first)
/packages
  /shared   -> tipos TS, esquemas Zod, constantes de roles/permisos, cliente API tipado
/docs       -> documentación técnica adicional generada durante el proyecto
/docker-compose.yml
/AGENTS.md
/00-INFORME-TECNICO.md
```

Usa **pnpm workspaces**. No dupliques tipos entre apps: todo tipo/esquema compartido vive en `packages/shared` y se importa desde ahí.

## 3. Reglas generales de implementación

1. **No implementes nada fuera del alcance del prompt de fase actual.** Si detectas que algo de una fase futura es un prerrequisito real, señálalo en tu respuesta antes de codificarlo, no lo hagas por tu cuenta.
2. **Cada fase debe quedar funcional y probable de forma aislada** (levantar el proyecto, correr las pruebas indicadas, usar la funcionalidad manualmente).
3. **TypeScript estricto** (`strict: true`) en todo el monorepo. Cero `any` salvo justificación explícita en comentario.
4. **Validación de entrada con Zod** en todos los endpoints del API, usando los esquemas de `packages/shared` cuando apliquen.
5. **RBAC**: nunca hardcodear checks de rol por nombre de rol en la lógica de negocio; usa siempre el middleware/función `requirePermission('recurso.accion')` contra la tabla de permisos.
6. **Datos sensibles** (historial psicológico, respuestas de encuestas socioeconómicas individuales): cualquier endpoint que los exponga debe pasar explícitamente por el chequeo de confidencialidad descrito en el informe técnico, y registrar el acceso en el log de auditoría correspondiente cuando aplique.
7. **Idempotencia** en todo endpoint relacionado con sincronización offline (asistencias): siempre usar `sync_uuid` generado en cliente para evitar duplicados.
8. **Migraciones**: todo cambio de esquema vía `prisma migrate dev --name <descripcion>`, nunca editar la base directamente.
9. **Commits**: un commit por unidad lógica, mensajes en español, formato `feat(api): descripción corta`, `fix(web): ...`, `chore: ...`.
10. **No inventes credenciales, llaves ni URLs de producción.** Todo secreto va en `.env` (con `.env.example` versionado, nunca `.env` real).
11. **Archivo de credenciales iniciales**: cualquier archivo que contenga contraseñas en texto plano (ej. `docs/CREDENCIALES-INICIALES.md`, resultados de importación masiva con contraseñas temporales) debe añadirse explícitamente a `.gitignore` y nunca debe hacerse commit de su contenido real.

## 4. Estilo de código

- Backend: Express con arquitectura por capas: `routes -> controllers -> services -> repositories (Prisma)`. Sin lógica de negocio en los controllers.
- Frontend web: componentes funcionales, TanStack Query para datos remotos, React Hook Form + Zod para formularios, Tailwind + shadcn/ui para UI. Un layout por rol (`/admin`, `/coordinador-general`, `/coordinador-carrera`, `/tutor`, `/alumno`, `/asistencia`).
- App móvil: Expo Router, estado local con Zustand o Context simple, SQLite vía `expo-sqlite` para la cola offline.
- Nombres de archivos: `kebab-case` para archivos, `PascalCase` para componentes React, `camelCase` para funciones/variables.
- Linter: ESLint + Prettier, configuración compartida en la raíz. Corre `pnpm lint` y `pnpm format` antes de dar por terminada una fase.

## 5. Pruebas

- Backend: Vitest o Jest para unit tests de `services`; Supertest para tests de integración de endpoints críticos (auth, permisos, idempotencia de asistencias).
- Frontend web: al menos pruebas de componente para formularios críticos (login, registro de sesión de tutoría, respuesta de encuesta).
- Cada prompt de fase incluye una sección "Criterios de aceptación" con pruebas manuales y/o automatizadas mínimas. No marques una fase como completa si no las cumple.

## 6. Cómo reportar el resultado de una fase

Al terminar una fase, responde siempre con:
1. Lista de archivos creados/modificados.
2. Comandos exactos para levantar y probar lo implementado.
3. Cualquier decisión de diseño que hayas tomado por ambigüedad del prompt (y por qué).
4. Pendientes o deuda técnica explícita que quede para fases futuras.

## 7. Variables de entorno esperadas (`.env.example` en `apps/api`)

```
DATABASE_URL=
REDIS_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
MINIO_ENDPOINT=
MINIO_ACCESS_KEY=
MINIO_SECRET_KEY=
MINIO_BUCKET=
SMTP_HOST=
SMTP_USER=
SMTP_PASS=
```

## 8. Estado del proyecto

Mantén actualizado `/docs/ESTADO.md` con una lista de fases completadas y fecha. Al iniciar cualquier fase, léelo primero para saber qué existe ya y no reimplementar nada.
