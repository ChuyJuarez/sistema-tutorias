# Auditoría de endpoints por permiso

Inventario de los endpoints del API (`apps/api/src/modules`) con el permiso exigido por el
middleware `requirePermission`. Además de este control de ruta, varios controladores aplican
chequeos de alcance/confidencialidad adicionales (se indican en notas). Todos los endpoints
requieren autenticación (`authenticate`) salvo los marcados como públicos.

Leyenda de permisos (definidos en `packages/shared/src/constants/permisos.ts`).

## Auth (`/auth`)

| Método | Ruta                    | Permiso                | Notas                                             |
| ------ | ----------------------- | ---------------------- | ------------------------------------------------- |
| POST   | `/auth/login`           | — (público)            | Rate limit `auth:login` (10/15 min).              |
| POST   | `/auth/refresh`         | — (público)            | Cookie httpOnly; rotación con whitelist en Redis. |
| POST   | `/auth/logout`          | — (público)            | Revoca refresh token.                             |
| POST   | `/auth/forgot-password` | — (público)            | Rate limit `auth:forgot`.                         |
| POST   | `/auth/reset-password`  | — (público)            | Rate limit `auth:reset`.                          |
| GET    | `/auth/me`              | `auth.*` (autenticado) | Devuelve roles y permisos del usuario.            |
| PATCH  | `/auth/password`        | autenticado            | Cambio de contraseña propia.                      |

## Usuarios (`/usuarios`)

| Método | Ruta                                 | Permiso                         |
| ------ | ------------------------------------ | ------------------------------- |
| GET    | `/usuarios`                          | `usuarios.ver`                  |
| POST   | `/usuarios`                          | `usuarios.crear`                |
| PATCH  | `/usuarios/:id`                      | `usuarios.editar`               |
| POST   | `/usuarios/:id/restablecer-password` | `usuarios.restablecer_password` |

Nota: `usuarios.crear/editar/ver` los tienen Admin, Coordinador General y Coordinador de
Carrera; este último acotado a su carrera en el controlador.

## Carreras (`/carreras`)

| Método | Ruta                        | Permiso                               |
| ------ | --------------------------- | ------------------------------------- |
| GET    | `/carreras`                 | autenticado (listado acotado por rol) |
| GET    | `/carreras/:id`             | autenticado                           |
| POST   | `/carreras`                 | `carreras.crear`                      |
| PATCH  | `/carreras/:id`             | `carreras.editar`                     |
| POST   | `/carreras/:id/desactivar`  | `carreras.editar`                     |
| POST   | `/carreras/:id/reactivar`   | `carreras.editar`                     |
| POST   | `/carreras/:id/coordinador` | `carreras.editar`                     |
| DELETE | `/carreras/:id/coordinador` | `carreras.editar`                     |

## Alumnos (`/alumnos`)

| Método | Ruta                                          | Permiso                                           |
| ------ | --------------------------------------------- | ------------------------------------------------- |
| GET    | `/alumnos/plantilla-importacion`              | `alumnos.importar`                                |
| POST   | `/alumnos/importar`                           | `alumnos.importar`                                |
| GET    | `/alumnos/importacion/resultado/:resultadoId` | `alumnos.importar`                                |
| GET    | `/alumnos/exportar`                           | `alumnos.exportar`                                |
| GET    | `/alumnos`                                    | `alumnos.ver`                                     |
| GET    | `/alumnos/sin-sesion`                         | `tutoria.ver`                                     |
| GET    | `/alumnos/:alumnoId/sesiones`                 | autenticado (alcance en controlador)              |
| GET    | `/alumnos/:alumnoId/historial`                | autenticado + **confidencialidad en controlador** |
| GET    | `/alumnos/:alumnoId/horas-extracurriculares`  | autenticado (alcance en controlador)              |
| GET    | `/alumnos/:alumnoId/historial/auditoria`      | `historial.auditar`                               |
| GET    | `/alumnos/:id`                                | `alumnos.ver`                                     |
| POST   | `/alumnos/:id/asignar-tutor`                  | `alumnos.editar`                                  |
| PATCH  | `/alumnos/:id`                                | `alumnos.editar`                                  |

Nota: el historial psicológico se expone solo si el ejecutor tiene `historial.ver_psicologico`
y los accesos se registran en el log de auditoría.

## Sesiones (`/sesiones`)

| Método | Ruta                          | Permiso             |
| ------ | ----------------------------- | ------------------- |
| GET    | `/sesiones/resumen-por-tutor` | `tutoria.ver`       |
| GET    | `/sesiones`                   | `tutoria.ver`       |
| POST   | `/sesiones`                   | `tutoria.registrar` |
| PATCH  | `/sesiones/:id`               | `tutoria.registrar` |
| DELETE | `/sesiones/:id`               | `tutoria.registrar` |

## Historial (`/historial`)

| Método | Ruta             | Permiso                                           |
| ------ | ---------------- | ------------------------------------------------- |
| POST   | `/historial`     | `historial.registrar`                             |
| GET    | `/historial/:id` | autenticado + **confidencialidad en controlador** |
| PATCH  | `/historial/:id` | `historial.registrar`                             |
| DELETE | `/historial/:id` | `historial.registrar`                             |

## Periodos (`/periodos`)

| Método | Ruta                    | Permiso              |
| ------ | ----------------------- | -------------------- |
| GET    | `/periodos`             | autenticado          |
| POST   | `/periodos`             | `periodos.gestionar` |
| PATCH  | `/periodos/:id`         | `periodos.gestionar` |
| POST   | `/periodos/:id/activar` | `periodos.gestionar` |

## Eventos y asistencia (`/eventos`)

| Método | Ruta                             | Permiso                                                 |
| ------ | -------------------------------- | ------------------------------------------------------- |
| GET    | `/eventos/qr/:alumnoId`          | autenticado (QR del propio alumno o alcance)            |
| GET    | `/eventos`                       | autenticado                                             |
| GET    | `/eventos/:id/alumnos`           | `eventos.tomar_asistencia`                              |
| GET    | `/eventos/:id`                   | autenticado                                             |
| POST   | `/eventos`                       | `eventos.gestionar`                                     |
| PATCH  | `/eventos/:id`                   | `eventos.gestionar`                                     |
| POST   | `/eventos/:id/desactivar`        | `eventos.gestionar`                                     |
| POST   | `/eventos/:id/asistencias/batch` | `eventos.tomar_asistencia`                              |
| POST   | `/eventos/:id/asistencias`       | `eventos.tomar_asistencia` (idempotente por `syncUuid`) |

## Encuestas (`/encuestas`)

| Método | Ruta                                | Permiso                                                      |
| ------ | ----------------------------------- | ------------------------------------------------------------ |
| GET    | `/encuestas`                        | `encuestas.gestionar`                                        |
| GET    | `/encuestas/activas`                | autenticado (solo alumnos)                                   |
| GET    | `/encuestas/resultados`             | `encuestas.ver_agregados`                                    |
| POST   | `/encuestas`                        | `encuestas.gestionar`                                        |
| PATCH  | `/encuestas/:id`                    | `encuestas.gestionar`                                        |
| POST   | `/encuestas/:id/desactivar`         | `encuestas.gestionar`                                        |
| POST   | `/encuestas/:id/respuestas`         | autenticado (solo alumnos; 409 si ya respondió)              |
| GET    | `/encuestas/:id/resultados`         | `encuestas.ver_agregados` (sin datos identificables)         |
| GET    | `/encuestas/:id/resultados/detalle` | `encuestas.ver_agregados` + **solo Admin/CG en controlador** |

## Indicadores (`/indicadores`)

| Método | Ruta                           | Permiso                   |
| ------ | ------------------------------ | ------------------------- |
| GET    | `/indicadores/socioeconomicos` | `encuestas.ver_agregados` |

## Dashboards (`/dashboard`)

| Método | Ruta                | Permiso                                         |
| ------ | ------------------- | ----------------------------------------------- |
| GET    | `/dashboard/global` | `reportes.ver`                                  |
| GET    | `/dashboard/tutor`  | autenticado (rol tutor; alcance en controlador) |
| GET    | `/dashboard/alumno` | autenticado (rol alumno)                        |

## Reportes (`/reportes`)

| Método | Ruta                    | Permiso        |
| ------ | ----------------------- | -------------- |
| GET    | `/reportes/asistencias` | `reportes.ver` |
| GET    | `/reportes/horas`       | `reportes.ver` |
| GET    | `/reportes/sesiones`    | `reportes.ver` |
| GET    | `/reportes/encuestas`   | `reportes.ver` |
| GET    | `/reportes/carrera.pdf` | `reportes.ver` |

## Configuración (`/configuracion`)

| Método | Ruta                         | Permiso        |
| ------ | ---------------------------- | -------------- |
| GET    | `/configuracion/topes-horas` | autenticado    |
| PUT    | `/configuracion/topes-horas` | `reportes.ver` |

> Nota de código: la ruta real del PUT solo exige `authenticate`; el controller restringe a
> rol `admin` por nombre (`configuracion.controller.ts`). Más restrictivo que lo documentado,
> pero con un chequeo de rol por nombre (ver deuda técnica en `docs/ESTADO.md`).

## Materias (`/carreras/:carreraId/materias`)

| Método | Ruta                                     | Permiso                     |
| ------ | ---------------------------------------- | --------------------------- |
| GET    | `/carreras/:carreraId/materias`          | autenticado                 |
| POST   | `/carreras/:carreraId/materias`          | `materias.gestionar`        |
| PATCH  | `/carreras/:carreraId/materias/:materiaId` | `materias.gestionar`      |
| DELETE | `/carreras/:carreraId/materias/:materiaId` | `materias.gestionar`      |

Nota: CC acotado a su carrera en el controlador; CG/Admin gestionan cualquier carrera. El
Tutor solo lista (no gestiona). DELETE responde 409 si la materia tiene calificaciones.

## Calificaciones (`/alumnos/:alumnoId/...` y `/calificaciones`)

| Método | Ruta                                        | Permiso                                                 |
| ------ | ------------------------------------------- | ------------------------------------------------------- |
| GET    | `/alumnos/plantilla-importacion-calificaciones` | `calificaciones.editar`                             |
| GET    | `/alumnos/:alumnoId/calificaciones`         | `calificaciones.ver` + **escalera de acceso en service** |
| POST   | `/alumnos/:alumnoId/calificaciones`         | `calificaciones.editar` + escalera                       |
| PATCH  | `/alumnos/:alumnoId/calificaciones/:calificacionId` | `calificaciones.editar` + escalera              |
| GET    | `/alumnos/:alumnoId/reporte-calificaciones` | `calificaciones.ver` + escalera                          |
| POST   | `/calificaciones/importar`                  | `calificaciones.editar` (permiso por alumno de cada fila)|
| GET    | `/calificaciones/exportar`                  | `calificaciones.ver` + escalera por alcance              |

Nota: la escalera (`calificaciones.acceso.ts`) resuelve por alumno: Tutor → solo tutorados
asignados; CC → su carrera; CG/Admin → cualquier; Alumno → solo lectura propia. La materia
debe pertenecer a la carrera del alumno (400 en caso contrario). Importación y exportación
identifican al alumno por `matricula`, nunca por id interno.

## Cobertura

- Todo endpoint de mutación de datos pasa por `requirePermission` salvo los de
  auth/self-service y los de consulta de alcance propio (sesiones/historial/horas del
  alumno/tutor autenticado), que se resuelven por identidad en el controlador.
- La matriz de permisos por rol vive en `packages/shared` (`PERMISOS_POR_ROL`); el catálogo
  se siembra con `ensureRolesAndPermissions` y se aplica con `requirePermission`.
