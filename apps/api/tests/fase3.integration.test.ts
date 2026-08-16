import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';

const PASSWORD = 'Test1234!';

async function login(email: string): Promise<LoginResponse> {
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return res.body as LoginResponse;
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function alumnoIdPorCorreo(token: string, correo: string): Promise<string> {
  const res = await request(app).get(`/alumnos?q=${correo}`).set(auth(token)).expect(200);
  const item = (res.body.items as Array<{ id: string }>)[0];
  expect(item).toBeTruthy();
  return item!.id;
}

async function sesionValida(alumnoId: string, fecha = new Date().toISOString()) {
  return {
    alumnoId,
    fecha,
    modalidad: 'presencial',
    motivo: 'Seguimiento académico',
    notas: 'Notas de la sesión.',
    planSeguimiento: 'Plan de seguimiento.',
    proximaCitaFecha: null,
  };
}

describe('Fase 3 — Registro de sesiones de tutoría', () => {
  it('Un tutor registra una sesión para un alumno asignado (201)', async () => {
    const tutor = await login('tutor-1@test.com');
    const admin = await login('admin@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const res = await request(app)
      .post('/sesiones')
      .set(auth(tutor.accessToken))
      .send(await sesionValida(a1))
      .expect(201);
    expect(res.body.tutorId).toBe(tutor.user.id);
    expect(res.body.alumnoId).toBe(a1);
  });

  it('Un tutor NO puede registrar una sesión para un alumno no asignado (403)', async () => {
    const tutor = await login('tutor-1@test.com');
    const admin = await login('admin@test.com');
    // alumno-3 es de Redes y su tutor es tutor-2.
    const a3 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-3@test.com');

    await request(app)
      .post('/sesiones')
      .set(auth(tutor.accessToken))
      .send(await sesionValida(a3))
      .expect(403);
  });

  it('Validación: faltan campos obligatorios (400)', async () => {
    const tutor = await login('tutor-1@test.com');
    await request(app)
      .post('/sesiones')
      .set(auth(tutor.accessToken))
      .send({ alumnoId: 'x', motivo: '' })
      .expect(400);
  });

  it('Un tutor solo edita sus propias sesiones (403 con las de otro)', async () => {
    const tutor1 = await login('tutor-1@test.com');
    const admin = await login('admin@test.com');
    const tutor2Id = (await login('tutor-2@test.com')).user.id;

    // sesión de tutor-2 con alumno-3 (seed).
    const res = await request(app)
      .get(`/sesiones?tutorId=${tutor2Id}`)
      .set(auth(admin.accessToken))
      .expect(200);
    const sesionAjenas = (res.body.items as Array<{ id: string; tutorId: string }>).find(
      (s) => s.tutorId === tutor2Id,
    );
    expect(sesionAjenas).toBeTruthy();

    await request(app)
      .patch(`/sesiones/${sesionAjenas!.id}`)
      .set(auth(tutor1.accessToken))
      .send({ motivo: 'Intento' })
      .expect(403);
  });

  it('Un Coordinador de Carrera ve sesiones de su carrera pero no las edita (403)', async () => {
    const cc = await login('coord-isi@test.com');

    const res = await request(app).get('/sesiones').set(auth(cc.accessToken)).expect(200);
    const items = res.body.items as Array<{ id: string; alumnoId: string; tutorId: string }>;
    expect(items.length).toBeGreaterThan(0);
    // Todas las sesiones visibles pertenecen a alumnos de ISI (tutor-1).
    for (const item of items) {
      expect(item.tutorId).toBe((await login('tutor-1@test.com')).user.id);
    }

    await request(app)
      .patch(`/sesiones/${items[0]!.id}`)
      .set(auth(cc.accessToken))
      .send({ motivo: 'X' })
      .expect(403);
  });
});

describe('Fase 3 — Historial de sesiones por alumno', () => {
  it('El alumno ve su propio historial ordenado por fecha', async () => {
    const alumno = await login('alumno-1@test.com');
    const admin = await login('admin@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const res = await request(app)
      .get(`/alumnos/${a1}/sesiones`)
      .set(auth(alumno.accessToken))
      .expect(200);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
    const fechas = (res.body.items as Array<{ fecha: string }>).map((i) =>
      new Date(i.fecha).getTime(),
    );
    expect(fechas[0]!).toBeGreaterThanOrEqual(fechas[1]!);
  });

  it('Un tutor asignado ve el historial; un tutor no asignado recibe 403', async () => {
    const admin = await login('admin@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const tutor1 = await login('tutor-1@test.com');
    await request(app).get(`/alumnos/${a1}/sesiones`).set(auth(tutor1.accessToken)).expect(200);

    const tutor2 = await login('tutor-2@test.com');
    await request(app).get(`/alumnos/${a1}/sesiones`).set(auth(tutor2.accessToken)).expect(403);
  });

  it('Un Coordinador de Carrera ve el historial de un alumno de su carrera', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');
    const res = await request(app)
      .get(`/alumnos/${a1}/sesiones`)
      .set(auth(cc.accessToken))
      .expect(200);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
  });
});

describe('Fase 3 — Alumnos sin sesión reciente', () => {
  it('refleja el umbral configurado (dias)', async () => {
    const admin = await login('admin@test.com');

    // alumno-2 (ISI, sin sesiones en seed): presente con umbral de 30 días.
    const res30 = await request(app)
      .get('/alumnos/sin-sesion?dias=30')
      .set(auth(admin.accessToken))
      .expect(200);
    const sinSesion30 = res30.body as Array<{ matricula: string }>;
    expect(sinSesion30.some((a) => a.matricula === '2024-002')).toBe(true);

    // alumno-3 tiene una sesión de hace ~120 días: aparece con dias=30 pero no con dias=200.
    expect(sinSesion30.some((a) => a.matricula === '2023-011')).toBe(true);
    const res200 = await request(app)
      .get('/alumnos/sin-sesion?dias=200')
      .set(auth(admin.accessToken))
      .expect(200);
    const sinSesion200 = res200.body as Array<{ matricula: string }>;
    expect(sinSesion200.some((a) => a.matricula === '2023-011')).toBe(false);

    // alumno-1 tiene sesión reciente (7 días): no aparece con umbral de 30.
    expect(sinSesion30.some((a) => a.matricula === '2024-001')).toBe(false);
  });

  it('un alumno deja de aparecer tras recibir una sesión reciente', async () => {
    const admin = await login('admin@test.com');
    const tutor1 = await login('tutor-1@test.com');
    const a2 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-2@test.com');

    const antes = await request(app)
      .get('/alumnos/sin-sesion?dias=30')
      .set(auth(admin.accessToken))
      .expect(200);
    expect(
      (antes.body as Array<{ matricula: string }>).some((a) => a.matricula === '2024-002'),
    ).toBe(true);

    await request(app)
      .post('/sesiones')
      .set(auth(tutor1.accessToken))
      .send(await sesionValida(a2))
      .expect(201);

    const despues = await request(app)
      .get('/alumnos/sin-sesion?dias=30')
      .set(auth(admin.accessToken))
      .expect(200);
    expect(
      (despues.body as Array<{ matricula: string }>).some((a) => a.matricula === '2024-002'),
    ).toBe(false);
  });
});

describe('Fase 3 — Resumen por tutor', () => {
  it('Coordinador de Carrera ve totales de sesiones por tutor de su carrera', async () => {
    const cc = await login('coord-isi@test.com');
    const res = await request(app)
      .get('/sesiones/resumen-por-tutor')
      .set(auth(cc.accessToken))
      .expect(200);
    const resumen = res.body as Array<{ tutorId: string; total: number }>;
    const tutor1Id = (await login('tutor-1@test.com')).user.id;
    const fila = resumen.find((r) => r.tutorId === tutor1Id);
    expect(fila).toBeTruthy();
    expect(fila!.total).toBeGreaterThanOrEqual(2);
  });
});
