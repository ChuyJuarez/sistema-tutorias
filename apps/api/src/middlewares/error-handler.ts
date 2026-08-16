import type { ErrorRequestHandler } from 'express';

import { ZodError } from 'zod';

import { HttpError } from '../lib/http-error';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Datos inválidos', details: err.issues });
  }
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({ error: err.message, details: err.details });
  }
  if (err?.name === 'MulterError') {
    return res.status(400).json({ error: 'Archivo inválido o demasiado grande' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
};
