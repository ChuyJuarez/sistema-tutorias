import type { RequestHandler } from 'express';

import { redis } from '../lib/redis';

export interface RateLimitOptions {
  windowSeconds: number;
  max: number;
  keyPrefix: string;
}

/** Limitador de tasa por IP con ventana fija, respaldado en Redis. */
export function rateLimit(opts: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    if (redis.status !== 'ready') {
      return next();
    }

    const key = `${opts.keyPrefix}:${req.ip ?? 'unknown'}`;
    try {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, opts.windowSeconds);
      }
      if (count > opts.max) {
        const retryAfter = await redis.ttl(key);
        return res.status(429).json({
          error: 'Demasiados intentos. Intente de nuevo más tarde.',
          retryAfter,
        });
      }
    } catch {
      return next();
    }
    return next();
  };
}
