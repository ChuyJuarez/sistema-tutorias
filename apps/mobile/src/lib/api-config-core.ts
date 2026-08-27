/** Helpers puros de configuración del servidor (sin dependencias de Expo, testeables en node). */

export const PREFIJO_URL_VALIDO = ['http://', 'https://'];

/** Normaliza una URL: recorta espacios y quita la barra final. */
export function normalizarUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** Valida que una URL sea una base http/https con host razonable. */
export function esUrlValida(url: string): boolean {
  const normalizada = normalizarUrl(url);
  if (!PREFIJO_URL_VALIDO.some((p) => normalizada.startsWith(p))) {
    return false;
  }
  const resto = normalizada.replace(/^https?:\/\//, '');
  if (!resto || /\s/.test(resto)) {
    return false;
  }
  return true;
}

/**
 * Resuelve la URL base del API con la precedencia documentada:
 * 1. Valor guardado por el usuario (SecureStore).
 * 2. Valor por defecto embebido en el build.
 * 3. null => la app queda "sin configurar".
 */
export function resolverUrlBase(guardada: string | null, porDefecto: string): string | null {
  if (guardada && guardada.trim()) {
    return normalizarUrl(guardada);
  }
  const def = normalizarUrl(porDefecto);
  return def ? def : null;
}

/** Ruta de health que se usa para probar la conexión. */
export const RUTA_HEALTH = '/health';
