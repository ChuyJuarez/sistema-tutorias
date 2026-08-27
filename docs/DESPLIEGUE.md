# Despliegue — Sistema de Tutorías Universitarias

Guía operativa para desplegar la pila en producción con `docker-compose.prod.yml`.
Asume que el servidor tiene Docker (con `docker compose` v2) y que se va a exponer el web
y el API detrás de un proxy reverso con TLS (recomendado; ver sección de HTTPS).

## 1. Requisitos

- Docker Engine + Docker Compose v2.
- Dominio público (o IP) para el web y para el API, con certificados TLS.
- PostgreSQL, Redis y MinIO **no** requieren instalación: se levantan como contenedores
  internos de la pila.

## 2. Estructura de archivos

| Archivo                    | Propósito                                                       |
| -------------------------- | --------------------------------------------------------------- |
| `docker-compose.prod.yml`  | Pila de producción (postgres, redis, minio, migrate, api, web). |
| `apps/api/Dockerfile.prod` | Imagen multi-stage del backend.                                 |
| `apps/web/Dockerfile.prod` | Imagen multi-stage del frontend (Vite build + nginx).           |
| `.env` (raíz)              | Secretos y configuración. Plantilla en `.env.example`.          |

## 3. Primer despliegue

### 3.1 Preparar el entorno

1. Clonar el repositorio en el servidor.
2. Crear el `.env` a partir de la plantilla:

   ```bash
   cp .env.example .env
   ```

3. Generar los secretos (mínimos sugeridos):

   ```bash
   openssl rand -hex 32                    # ENCRYPTION_KEY (AES-256-GCM)
   openssl rand -base64 48                 # JWT_ACCESS_SECRET
   openssl rand -base64 48                 # JWT_REFRESH_SECRET
   openssl rand -base64 24                 # POSTGRES_PASSWORD / MINIO_SECRET_KEY
   ```

   Completar en `.env`:
   - `DATABASE_URL` (con la password de Postgres elegida).
   - `PUBLIC_API_URL` (URL pública del API, ej. `https://api.midominio.com`).
   - `CORS_ORIGIN` (URL pública del web, ej. `https://app.midominio.com`).
   - `COOKIE_SECURE=true` (el web debe servirse por HTTPS).
   - `API_PORT` / `WEB_PORT` (puertos del host; por defecto 3000 y 8080).

### 3.2 Levantar la pila

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

El flujo es: `postgres`/`redis`/`minio` suben y pasan sus healthchecks; el servicio
`migrate` aplica `prisma migrate deploy`; la API y el web arrancan después.

Verificación:

```bash
docker compose -f docker-compose.prod.yml ps          # todos "healthy"
curl http://localhost:3000/health                      # {"status":"ok","db":"connected"}
curl -I http://localhost:8080/                         # HTTP/1.1 200 (SPA)
```

> **Puertos**: por convención el API se expone en el **3000** y el web en el **8080**
> (`API_PORT` / `WEB_PORT` en `.env`). El bundle del web embebe `PUBLIC_API_URL` (la URL
> pública del API), así que si cambias el dominio o el puerto hay que reconstruir la imagen
> `web` (ver §6.3).

### 3.2.1 Migraciones de versiones nuevas

Las migraciones de todas las fases (incluidas las de Fases 11 a 13: materias/calificaciones,
`fecha` y el índice único de una asistencia por día en eventos recurrentes) se aplican solas
por el servicio `migrate` (`prisma migrate deploy`) antes de arrancar la API. **No hay que
ejecutar ningún paso manual**: basta con reconstruir e incluir las nuevas migraciones, que ya
viajan dentro de la imagen (`apps/api/prisma/migrations`).

- Ninguna de las fases recientes agregó variables de entorno nuevas; el `.env` de §3.1 sigue
  siendo suficiente.
- En eventos recurrentes no hace falta configurar nada adicional: el rango `fechaInicio`/`
  fechaFin` y los días de la semana se gestionan desde la interfaz web.
- La migración de `fecha` rellena automáticamente los registros de asistencia existentes desde
  `fechaHoraLocal`; no cambia datos previos de eventos no recurrentes.

### 3.3 Crear el administrador inicial

> **Importante:** en producción NO se usa `db:seed` (crea usuarios de prueba con contraseñas
> conocidas). Se crea el admin con el script idempotente:

```bash
docker compose -f docker-compose.prod.yml exec api \
  sh -c "ADMIN_EMAIL=admin@midominio.com npx tsx scripts/bootstrap-admin.ts"
```

El script genera una contraseña aleatoria de 24 caracteres, la imprime en consola y la
guarda en `docs/CREDENCIALES-INICIALES.md` (dentro del contenedor, **no versionada**).
El admin deberá cambiar la contraseña en el primer inicio de sesión.

## 4. HTTPS, CORS y CSP (exposición externa)

La pila no termina TLS por sí misma. Se recomienda un proxy reverso (Caddy, nginx de host,
Traefik) que:

1. Termine TLS para `https://app.midominio.com` → `http://127.0.0.1:${WEB_PORT}`.
2. Termine TLS para `https://api.midominio.com` → `http://127.0.0.1:${API_PORT}`.
3. Envíe `X-Forwarded-Proto` / `X-Forwarded-For` correctamente.

Variables que dependen del dominio público:

- `PUBLIC_API_URL` = `https://api.midominio.com` → se usa para el CSP `connect-src` del API
  y se **embebe en el bundle web** (`VITE_API_URL`). Si cambia el dominio, hay que
  reconstruir la imagen `web` (ver §6.3).
- `CORS_ORIGIN` = `https://app.midominio.com` → allowlist CORS del API (separar varios
  orígenes con coma).
- `COOKIE_SECURE=true` → el cookie de refresh se marca `Secure` (solo se enviará por HTTPS).

Nota sobre cookies: el refresh token viaja en cookie httpOnly `SameSite=Lax`. Si el web y el
API están en dominios distintos, el cookie se envía en peticiones del mismo sitio; con
`SameSite=Lax` funciona cuando ambos están bajo el mismo dominio raíz (ej. `app.midominio.com`
y `api.midominio.com`). Si se usaran dominios de primer nivel distintos, habría que revisar la
estrategia de sesión.

## 5. Backups (PostgreSQL)

Backup completo con `pg_dump` (ejecutar desde el host):

```bash
docker exec tutorias-prod-postgres pg_dump -U tutoria -d tutorias -Fc -f /tmp/backup.dump
docker cp tutorias-prod-postgres:/tmp/backup.dump ./backup-$(date +%Y%m%d).dump
```

Programar en cron, por ejemplo a las 02:00, reteniendo los últimos 14 días:

```cron
0 2 * * *  cd /opt/sistema-tutorias && docker exec tutorias-prod-postgres pg_dump -U tutoria -d tutorias -Fc -f /tmp/backup.dump && docker cp tutorias-prod-postgres:/tmp/backup.dump backups/$(date +\%Y\%m\%d).dump && find backups -name '*.dump' -mtime +14 -delete
```

Restauración (BD nueva):

```bash
docker exec -i tutorias-prod-postgres psql -U tutoria -d tutorias < /tmp/backup.sql   # texto
# o formato custom:
docker cp backup.dump tutorias-prod-postgres:/tmp/backup.dump
docker exec tutorias-prod-postgres pg_restore -U tutoria -d tutorias --clean --if-exists /tmp/backup.dump
```

> Los archivos subidos viven en el volumen de MinIO (`minio_data`) y los tokens/sesiones en
> Redis (`redis_data`): si se restauran solo los datos de Postgres, las sesiones activas se
> perderán (los clientes volverán a iniciar sesión), lo cual es correcto.

## 6. Mantenimiento

### 6.1 Actualizar la aplicación

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
# Las migraciones nuevas se aplican solas vía el servicio `migrate`.
```

### 6.2 Rotación de secretos

1. Actualizar el/los valores en `.env`.
2. Recrear solo los contenedores afectados:

   ```bash
   docker compose -f docker-compose.prod.yml up -d api
   ```

3. **`ENCRYPTION_KEY`**: es la clave de cifrado en reposo de los historiales sensibles.
   **No rotarla a la ligera**: los datos cifrados con la clave anterior dejarán de poder
   descifrarse (se mostrará `(descifrado no disponible)`). Si se rota, debe reescribirse el
   historial (un proceso de re-cifrado) o aceptarse la pérdida de lectura de los datos viejos.
   Cambios de `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` invalidan todos los tokens
   emitidos previamente (cierre de sesión global), lo cual es seguro.

### 6.3 Cambio de dominio público

1. Cambiar `PUBLIC_API_URL` y `CORS_ORIGIN` en `.env`.
2. Reconstruir el web (el bundle embebe `VITE_API_URL`):

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build web api
   ```

3. Actualizar los certificados del proxy reverso y el DNS.

### 6.4 Logs y estado

```bash
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml ps
```

## 7. Rollback

Si una versión falla:

```bash
# Volver a un commit anterior y reconstruir:
git checkout <tag-o-commit-anterior>
docker compose -f docker-compose.prod.yml up -d --build

# Si la BD ya migró y el rollback la rompe: restaurar el backup (sección 5).
# Las migraciones no se deshacen automáticamente; revertir implica una migración inversa
# manual o restaurar el backup previo.
```

## 8. Notas de seguridad

- No exponer los puertos internos de `postgres`, `redis` ni `minio` al host (en
  `docker-compose.prod.yml` **no** publican puertos).
- `.env` nunca se versiona; solo `.env.example`.
- El API aplica CSP en producción, rate limiting global y por endpoint de auth, límite de
  cuerpo de 256 KB y sanitización de entrada (ver Fase 9).
- Mantener imágenes actualizadas (`docker compose -f docker-compose.prod.yml pull` para las
  de terceros) y revisar las versiones de `postgres`/`redis`/`minio`.
- Configurar el firewall para que solo `WEB_PORT` y `API_PORT` sean alcanzables desde el
  proxy reverso.
