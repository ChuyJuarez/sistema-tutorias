import type { RequestHandler } from 'express';

import { TopesHorasSchema } from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { getTopesHoras, setTopesHoras } from './configuracion.service';

function ejecutor(req: Parameters<RequestHandler>[0]) {
  const auth = req.auth;
  if (!auth) {
    throw new Error('Ejecutor no autenticado');
  }
  return { id: auth.user.id, roles: auth.roles.map((r) => r.nombre) };
}

export const getTopes: RequestHandler = async (_req, res, next) => {
  try {
    res.json(await getTopesHoras());
  } catch (err) {
    next(err);
  }
};

export const putTopes: RequestHandler = async (req, res, next) => {
  try {
    // Configuración global: solo el Administrador.
    const roles = ejecutor(req).roles;
    if (!roles.includes('admin')) {
      throw new HttpError(403, 'Solo el Administrador puede configurar los topes de horas');
    }
    const input = TopesHorasSchema.parse(req.body);
    res.json(
      await setTopesHoras({
        deportivo: input.deportivo ?? null,
        academico: input.academico ?? null,
        cultural: input.cultural ?? null,
      }),
    );
  } catch (err) {
    next(err);
  }
};
