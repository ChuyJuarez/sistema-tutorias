import crypto from 'node:crypto';

import type { AuthMeResponse, LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { storePasswordResetToken } from '../src/lib/session-store';

const PASSWORD = 'Test1234!';

async function login(email: string): Promise<{ body: LoginResponse; cookie?: string }> {
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  const setCookies = (res.headers['set-cookie'] ?? []) as string[];
  const cookie = setCookies.find((c) => c.startsWith('refresh_token='))?.split(';')[0];
  return { body: res.body as LoginResponse, cookie };
}

describe('POST /auth/login', () => {
  it('devuelve accessToken y usuario con permisos esperados', async () => {
    const { body } = await login('admin@test.com');
    expect(body.accessToken).toBeTruthy();
    expect(body.user.email).toBe('admin@test.com');
    expect(body.user.permisos).toContain('carreras.crear');
    expect(body.user.permisos).toContain('roles.gestionar');
    expect(body.user.roles.map((r) => r.nombre)).toContain('admin');
  });

  it('rechaza contraseña incorrecta con 401', async () => {
    await request(app)
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'incorrecta' })
      .expect(401);
  });

  it('rechaza correo inexistente con 401', async () => {
    await request(app)
      .post('/auth/login')
      .send({ email: 'no-existe@test.com', password: PASSWORD })
      .expect(401);
  });

  it('rechaza un cuerpo inválido con 400', async () => {
    await request(app).post('/auth/login').send({ email: 'no-valid-email' }).expect(400);
  });
});

describe('GET /auth/me', () => {
  it('devuelve roles y permisos efectivos del usuario', async () => {
    const { body } = await login('tutor-2@test.com');
    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);

    const meBody = me.body as AuthMeResponse;
    expect(meBody.email).toBe('tutor-2@test.com');
    expect(meBody.roles.map((r) => r.nombre)).toEqual(
      expect.arrayContaining(['tutor', 'tomador_asistencia']),
    );
    expect(meBody.permisos).toContain('tutoria.registrar');
    expect(meBody.permisos).toContain('eventos.tomar_asistencia');
  });

  it('rechaza sin token con 401', async () => {
    await request(app).get('/auth/me').expect(401);
  });
});

describe('POST /auth/refresh (rotación)', () => {
  it('rota el refresh token y deja inválido el anterior', async () => {
    const { cookie } = await login('coord-general@test.com');
    expect(cookie).toBeTruthy();

    const r1 = await request(app).post('/auth/refresh').set('Cookie', cookie!).expect(200);
    expect(r1.body.accessToken).toBeTruthy();
    const newCookie = (r1.headers['set-cookie'] as string[] | undefined)
      ?.find((c) => c.startsWith('refresh_token='))
      ?.split(';')[0];
    expect(newCookie).toBeTruthy();

    // El token viejo ya no debe funcionar (rotación).
    await request(app).post('/auth/refresh').set('Cookie', cookie!).expect(401);

    // El nuevo sí funciona.
    const r3 = await request(app).post('/auth/refresh').set('Cookie', newCookie!).expect(200);
    expect(r3.body.accessToken).toBeTruthy();
  });

  it('rechaza sin cookie con 401', async () => {
    await request(app).post('/auth/refresh').expect(401);
  });
});

describe('POST /auth/logout (invalidación)', () => {
  it('invalida la sesión: el refresh token ya no sirve', async () => {
    const { cookie } = await login('alumno-1@test.com');
    expect(cookie).toBeTruthy();

    const out = await request(app).post('/auth/logout').set('Cookie', cookie!);
    expect([200, 204]).toContain(out.status);

    await request(app).post('/auth/refresh').set('Cookie', cookie!).expect(401);
  });
});

describe('RBAC — GET/POST /carreras', () => {
  it('todos los usuarios autenticados pueden listar carreras (GET /carreras)', async () => {
    const { body } = await login('alumno-1@test.com');
    const res = await request(app)
      .get('/carreras')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('usuario con carreras.ver obtiene 200 con la lista', async () => {
    const { body } = await login('coord-general@test.com');
    const res = await request(app)
      .get('/carreras')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
  });

  it('usuario sin carreras.crear recibe 403 en POST /carreras', async () => {
    const { body } = await login('tutor-1@test.com');
    await request(app)
      .post('/carreras')
      .send({ nombre: 'Carrera X', facultad: 'Facultad' })
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(403);
  });

  it('usuario con carreras.crear puede crear una carrera (201)', async () => {
    const { body } = await login('admin@test.com');
    const nombre = `Carrera Test ${Date.now()}`;
    const res = await request(app)
      .post('/carreras')
      .send({ nombre, facultad: 'Facultad de Prueba' })
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(201);
    expect(res.body.nombre).toBe(nombre);
  });

  it('sin token recibe 401', async () => {
    await request(app).get('/carreras').expect(401);
  });
});

describe('Recuperación de contraseña', () => {
  it('forgot-password responde 200 sin revelar si el correo existe', async () => {
    await request(app).post('/auth/forgot-password').send({ email: 'admin@test.com' }).expect(200);
    await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'no-existe@test.com' })
      .expect(200);
  });

  it('reset-password con token válido permite cambiar la contraseña', async () => {
    // Usuario nuevo (no de seed) para no alterar contraseñas que otros tests asumen.
    const admin = await login('admin@test.com');
    const email = `reset-nuevo-${Date.now()}@test.com`;
    await request(app)
      .post('/usuarios')
      .set('Authorization', `Bearer ${admin.body.accessToken}`)
      .send({ email, nombre: 'Reset', apellidos: 'Nuevo', roles: ['tomador_asistencia'] })
      .expect(201);

    const jti = crypto.randomUUID();
    await storePasswordResetToken(jti, email);

    const res = await request(app)
      .post('/auth/reset-password')
      .send({ token: jti, password: 'NuevaPass123!' })
      .expect(200);
    expect(res.body.message).toBeTruthy();

    // El login con la nueva contraseña funciona.
    await request(app).post('/auth/login').send({ email, password: 'NuevaPass123!' }).expect(200);
  });
  it('reset-password con token inválido responde 400', async () => {
    await request(app)
      .post('/auth/reset-password')
      .send({ token: 'token-inexistente', password: 'NuevaPass123!' })
      .expect(400);
  });
});

describe('PATCH /auth/password', () => {
  it('cambia la contraseña propia y desactiva debeCambiarPassword', async () => {
    const { body } = await login('alumno-2@test.com');

    const res = await request(app)
      .patch('/auth/password')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .send({ passwordActual: PASSWORD, passwordNueva: 'MiNuevaPass1!' })
      .expect(200);
    expect(res.body.message).toBeTruthy();

    // Login con la nueva contraseña.
    await request(app)
      .post('/auth/login')
      .send({ email: 'alumno-2@test.com', password: 'MiNuevaPass1!' })
      .expect(200);
  });

  it('rechaza contraseña actual incorrecta con 400', async () => {
    const { body } = await login('alumno-3@test.com');
    await request(app)
      .patch('/auth/password')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .send({ passwordActual: 'incorrecta', passwordNueva: 'MiNuevaPass1!' })
      .expect(400);
  });
});
