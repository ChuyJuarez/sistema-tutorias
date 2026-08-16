import Redis from 'ioredis';

export const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
  maxRetriesPerRequest: 2,
});

redis.on('error', () => {
  // Redis no disponible: las funciones que dependen de él fallan de forma aislada,
  // sin tumbar la API (el rate limiter degrada a "no limitar" y el refresh token falla con 401).
});
