import type { RequestHandler } from 'express';

/** Elimina bytes nulos y caracteres de control (no visibles) de los strings, recursivamente. */
function limpiarValor(valor: unknown): unknown {
  if (typeof valor === 'string') {
    // eslint-disable-next-line no-control-regex
    return valor.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  }
  if (Array.isArray(valor)) {
    return valor.map(limpiarValor);
  }
  if (valor !== null && typeof valor === 'object') {
    const salida: Record<string, unknown> = {};
    for (const [clave, v] of Object.entries(valor as Record<string, unknown>)) {
      salida[clave] = limpiarValor(v);
    }
    return salida;
  }
  return valor;
}

/** Sanitización ligera de entradas JSON (anti-inyección de caracteres de control). */
export const sanitizarEntrada: RequestHandler = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = limpiarValor(req.body);
  }
  next();
};
