import { execSync } from 'node:child_process';

import { Client } from 'pg';

import { redis } from '../src/lib/redis';

function testDatabaseUrl(): string {
  return (
    process.env.TEST_DATABASE_URL ?? 'postgresql://tutoria:tutoria@localhost:5432/tutorias_test'
  );
}

/** URL del servidor postgres (sin base de datos concreta) para conectarse a la base `postgres`. */
function serverUrl(url: string): string {
  const u = new URL(url);
  u.pathname = '/postgres';
  u.search = '';
  return u.toString();
}

async function ensureDatabaseExists(): Promise<void> {
  const url = testDatabaseUrl();
  const dbName = new URL(url).pathname.replace(/^\//, '');

  const client = new Client({ connectionString: serverUrl(url) });
  try {
    await client.connect();
    const res = await client.query('SELECT 1 AS exists FROM pg_database WHERE datname = $1', [
      dbName,
    ]);
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}

export default async function setup(): Promise<void> {
  await ensureDatabaseExists();
  const env = { ...process.env, DATABASE_URL: testDatabaseUrl() };
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env });
  execSync('npx prisma db seed', { stdio: 'inherit', env });

  // Limpia los contadores de rate-limit y tokens compartidos en Redis para que
  // cada corrida de tests sea hermética (login por IP y límite global).
  const keys = await redis.keys('auth:*');
  const keysGlobales = await redis.keys('global:*');
  const aBorrar = [...keys, ...keysGlobales];
  if (aBorrar.length > 0) {
    await redis.del(aBorrar);
  }
  await redis.quit();
}
