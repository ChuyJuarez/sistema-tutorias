import type { RequestHandler } from 'express';

import { HttpError } from '../lib/http-error';

/** Bloquea la petición si el usuario autenticado no tiene el permiso indicado. */
export function requirePermission(permiso: string): RequestHandler {
  return (req, _res, next) => {
    const auth = req.auth;
    if (!auth) {
      return next(new HttpError(401, 'No autenticado'));
    }
    if (!auth.permisos.includes(permiso)) {
      return next(new HttpError(403, `Permiso requerido: ${permiso}`));
    }
    return next();
  };
}
