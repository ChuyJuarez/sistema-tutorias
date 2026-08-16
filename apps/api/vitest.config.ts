import { defineConfig } from 'vitest/config';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://tutoria:tutoria@localhost:5432/tutorias_test';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    globalSetup: './tests/global-setup.ts',
    testTimeout: 30000,
    hookTimeout: 90000,
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabaseUrl,
      REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
      JWT_ACCESS_SECRET: 'test-only-access-secret',
      JWT_REFRESH_SECRET: 'test-only-refresh-secret',
      CORS_ORIGIN: 'http://localhost:5173',
      NODE_ENV: 'test',
      LOGIN_RATE_LIMIT_MAX: '1000',
      FORGOT_RATE_LIMIT_MAX: '1000',
      RESET_RATE_LIMIT_MAX: '1000',
      GLOBAL_RATE_LIMIT_MAX: '1000000',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    },
  },
});
