import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración dinámica del app. Lee dos variables de entorno del proceso de build
 * (nunca fijadas en el código versionado; se inyectan desde .env local o EAS secrets):
 *  - EXPO_PUBLIC_API_URL_DEFAULT: URL por defecto del API (fallback si el usuario no
 *    ha guardado una URL). Si está vacía, la app arranca "sin configurar" y fuerza la
 *    pantalla de configuración.
 *  - EXPO_PUBLIC_CONFIG_UNLOCK_CODE: código que protege la pantalla de configuración.
 */
export default ({ config }: ConfigContext): ExpoConfig =>
  ({
    ...config,
    extra: {
      ...config.extra,
      apiUrlDefault: process.env.EXPO_PUBLIC_API_URL_DEFAULT ?? '',
      configUnlockCode: process.env.EXPO_PUBLIC_CONFIG_UNLOCK_CODE ?? '',
    },
  }) as ExpoConfig;
