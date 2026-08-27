# Despliegue de la app móvil (Android) — Sistema de Tutorías

Guía para generar y distribuir el APK de `apps/mobile`, y para que un usuario final cambie
el servidor desde la app ya instalada.

## 1. Modelo de configuración del servidor (tiempo de ejecución)

La URL base del API **no se fija en el código**: se resuelve en cada request con esta
precedencia (`apps/mobile/src/lib/api-config.ts`):

1. **Valor guardado por el usuario** (persistido en `expo-secure-store`).
2. **Valor por defecto embebido en el build** (`EXPO_PUBLIC_API_URL_DEFAULT` leído en
   `app.config.ts`).
3. Si no hay ninguno, la app queda **"sin configurar"** y fuerza la pantalla
   `Configuración del servidor` antes de cualquier otra acción.

La pantalla de configuración está protegida por un **código de configuración** compilado
vía `EXPO_PUBLIC_CONFIG_UNLOCK_CODE` (ver §4). Así, cualquiera que instale el APK no puede
apuntar el dispositivo a un servidor arbitrario por error o malicia.

Al cambiar la URL guardada, la app **invalida la sesión** (el token pertenecía al servidor
anterior) y, si hay asistencias pendientes de sincronizar, muestra la advertencia:
"Tienes N asistencias sin sincronizar con el servidor actual, ¿deseas continuar?" antes de
confirmar. La cola local (SQLite) **no se pierde** al cambiar de servidor.

## 2. Variables de entorno de build

| Variable                         | Propósito                                                         |
| -------------------------------- | ----------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL_DEFAULT`    | URL por defecto del API. Vacía ⇒ la app arranca "sin configurar". |
| `EXPO_PUBLIC_CONFIG_UNLOCK_CODE` | Código que desbloquea la pantalla de configuración.               |

**Nunca** se escriben en código versionado ni en `eas.json`: se inyectan desde:

- **Build local**: un `.env` en `apps/mobile` (gitignored) o variables del shell.
- **EAS Build**: secretos/variables de entorno del proyecto EAS (los prefijos `EXPO_PUBLIC_*`
  se exponen automáticamente al build).

## 3. Generar un nuevo APK

### 3.1 Requisitos

- Node.js 20+ con pnpm.
- JDK 17/21 (en Windows se puede usar el JBR de Android Studio).
- Android SDK (platform, build-tools y NDK; Gradle auto-instala el NDK si falta).
- En Windows, rutas largas: el build falla con `Filename longer than 260 characters` si
  Windows no tiene activada la política de long paths (`LongPathsEnabled=1`) o si el CMake
  del SDK usa un ninja antiguo (reemplazar `Sdk/cmake/<version>/bin/ninja.exe` por
  `ninja-win` ≥ 1.11 de https://github.com/ninja-build/ninja/releases).

### 3.2 Pasos

```bash
cd apps/mobile

# 1) Configurar variables (o exportarlas en el shell)
cat > .env <<'EOF'
EXPO_PUBLIC_API_URL_DEFAULT=https://api.shuyjhomelab.online
EXPO_PUBLIC_CONFIG_UNLOCK_CODE=CODIGO_REAL
EOF

# 2) Instalar dependencias (desde la raíz del monorepo)
pnpm install

# 3a) APK local, SIN EAS (recomendado para distribución directa)
#     Genera el proyecto nativo y compila el APK release firmado con el keystore de debug
#     (o con tu keystore si configuras uno; ver §5).
export EXPO_PUBLIC_API_URL_DEFAULT=https://api.shuyjhomelab.online
export EXPO_PUBLIC_CONFIG_UNLOCK_CODE=CODIGO_REAL
npx expo run:android --variant release

# El APK queda en:
#   android/app/build/outputs/apk/release/app-release.apk

# 3b) Alternativa con EAS (requiere cuenta EAS y `eas login`; los secretos se definen con
#     `eas env:create --name EXPO_PUBLIC_CONFIG_UNLOCK_CODE ...` o en el dashboard)
npx eas-cli build --platform android --profile preview --local
# o en la nube de EAS:
npx eas-cli build --platform android --profile preview
```

`eas.json` define dos perfiles (sin valores en texto plano; las variables llegan por
`.env`/secretos):

- `preview` → `distribution: internal`, `buildType: apk` (APK instalable directo).
- `production` → `buildType: apk` (distribución directa; si algún día se publica en
  Google Play, cambiar a `app-bundle` y generar un AAB).

### 3.3 Nota: `reactNativeArchitectures`

Por defecto el build compila 4 ABIs (APK más grande y compilación más lenta). Si el parque
de dispositivos es solo arm64, se puede limitar en `android/gradle.properties`:

```properties
reactNativeArchitectures=arm64-v8a
```

## 4. Código de configuración

- **Propósito**: impedir que cualquier persona con el APK pueda ver o modificar la URL del
  servidor sin autorización. Se pide al entrar a la pantalla `Configuración del servidor`.
- **Cómo se define al compilar**: se inyecta como `EXPO_PUBLIC_CONFIG_UNLOCK_CODE` (`.env`
  local o secreto de EAS). No existe ningún valor en el código versionado.
- **Valor del build actual**: está en `apps/mobile/.env` (gitignored). No se incluye en este
  documento versionado a propósito. Si se pierde, se genera un build nuevo con otro código
  y se redistribuye.
- Código incorrecto ⇒ la pantalla se mantiene bloqueada ("Código incorrecto.") y no se ve
  ni modifica la URL.

## 5. Firma (keystore) y respaldo

El APK debe estar firmado para instalarse y actualizarse.

- **Flujo local sin EAS**: el template de Expo firma el `release` con el **keystore de
  debug** (`android/app/debug.keystore`). Sirve para distribución interna, pero **no** para
  publicar en Play Store.
- **Para un lanzamiento real**, generar un keystore propio una sola vez:

  ```bash
  keytool -genkeypair -v -keystore tutorias-release.keystore \
    -alias tutorias -keyalg RSA -keysize 2048 -validity 10000
  ```

  Guardarlo **fuera del repositorio** y apuntar a él en `android/gradle.properties` o en
  `credentials.json` de EAS (ambos gitignored).

- **Respaldo del keystore** (crítico):
  - El keystore y sus contraseñas son **irrecuperables** si se pierden. Sin él no se puede
    firmar una actualización sobre la misma instalación; habría que desinstalar y reinstalar
    (pérdida de datos locales y de la cola de asistencias pendientes).
  - Guardar copias en al menos 2 ubicaciones distintas y seguras (gestor de contraseñas,
    almacenamiento cifrado, caja fuerte de la institución), incluyendo las contraseñas del
    `store` y del `key`.
  - Si se usa EAS en la nube, EAS guarda el keystore y permite exportarlo desde el dashboard
    (`eas credentials`); exportarlo y respaldarlo igualmente.

## 6. Distribución del APK

El flujo por defecto es **distribución directa del APK** (no se asume Google Play):

- Compartir el archivo directamente (correo interno, carpeta de red, WhatsApp/Telegram
  institucional) e indicar a cada usuario que **habilite "instalar apps de orígenes
  desconocidos"** para ese origen en Ajustes.
- Opcional: subirlo a un canal de descarga interna (Google Drive, una URL protegida) y
  difundir el enlace + versión.

> La app no está firmada para Play Store en esta fase; si se decide publicar ahí, se
> generará un AAB con un keystore de release y se seguirá el flujo de Google Play Console.

## 7. Cómo un usuario final cambia el servidor

1. Abrir la app. Si ya hay sesión, cerrarla ("Cerrar sesión") para volver al login.
2. En el login, tocar el enlace discreto **"Configurar servidor"**.
3. Introducir el **código de configuración** (lo entrega el administrador) y tocar
   **"Desbloquear"**.
4. En el campo de texto escribir la URL base del API (ej. `https://api.midominio.com`).
5. Tocar **"Probar conexión"**: debe mostrar "Conexión exitosa." (comprueba `GET {url}/health`).
6. Tocar **"Guardar"**. Si hay asistencias sin sincronizar, aparecerá la advertencia;
   confirmar para continuar.
7. La sesión se invalida: iniciar sesión de nuevo contra el nuevo servidor.

Para comprobar que la app apunta al servidor nuevo, iniciar sesión: si el servidor no
responde o las credenciales no existen ahí, el login fallará; al volver a configurar el
servidor correcto, funciona de nuevo — todo sin reinstalar ni recompilar.

## 8. Documentación relacionada

- `docs/ESTADO.md` — estado del proyecto y deuda técnica.
- `apps/mobile/src/lib/api-config.ts` — servicio de configuración del servidor.
- `apps/mobile/src/screens/ConfigurarServidorScreen.tsx` — pantalla de configuración.
