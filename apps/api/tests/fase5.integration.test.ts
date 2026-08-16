import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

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

function rangoAncho() {
  return { fechaInicio: '2026-01-01T00:00:00.000Z', fechaFin: '2030-12-31T00:00:00.000Z' };
}

async function crearEvento(
  token: string,
  body: { nombre: string; tipo: string; horasOtorgadas: number; carreraId?: string | null },
) {
  const res = await request(app)
    .post('/eventos')
    .set(auth(token))
    .send({ ...rangoAncho(), ...body })
    .expect(201);
  return res.body as { id: string };
}

async function qrAlumnoPorCorreo(token: string, correo: string): Promise<string> {
  const res = await request(app).get(`/alumnos?q=${correo}`).set(auth(token)).expect(200);
  const item = (res.body.items as Array<{ id: string; qrUuid: string }>)[0];
  expect(item).toBeTruthy();
  return item!.qrUuid;
}

describe('Fase 5 — Idempotencia de asistencia (syncUuid)', () => {
  it('enviar el mismo syncUuid dos veces no duplica y la segunda dice ya_existente', async () => {
    const admin = await login('admin@test.com');
    const evento = await crearEvento(admin.accessToken, {
      nombre: 'Evento Idempotencia',
      tipo: 'deportivo',
      horasOtorgadas: 2,
    });
    const qr = await qrAlumnoPorCorreo(admin.accessToken, 'alumno-1@test.com');
    const body = { qrUuid: qr, syncUuid: 'sync-001', fechaHoraLocal: new Date().toISOString() };

    const r1 = await request(app)
      .post(`/eventos/${evento.id}/asistencias`)
      .set(auth(admin.accessToken))
      .send(body)
      .expect(201);
    expect(r1.body.resultado).toBe('creado');

    const r2 = await request(app)
      .post(`/eventos/${evento.id}/asistencias`)
      .set(auth(admin.accessToken))
      .send(body)
      .expect(200);
    expect(r2.body.resultado).toBe('ya_existente');

    const count = await prisma.asistenciaEvento.count({ where: { eventoId: evento.id } });
    expect(count).toBe(1);
  });

  it('el batch procesa mezcla de válidos, duplicados e inválidos sin abortar', async () => {
    const admin = await login('admin@test.com');
    const evento = await crearEvento(admin.accessToken, {
      nombre: 'Evento Batch',
      tipo: 'cultural',
      horasOtorgadas: 1.5,
    });
    const qr1 = await qrAlumnoPorCorreo(admin.accessToken, 'alumno-1@test.com');
    const qr3 = await qrAlumnoPorCorreo(admin.accessToken, 'alumno-3@test.com');

    const res = await request(app)
      .post(`/eventos/${evento.id}/asistencias/batch`)
      .set(auth(admin.accessToken))
      .send({
        asistencias: [
          { qrUuid: qr1, syncUuid: 'b-1', fechaHoraLocal: new Date().toISOString() },
          { qrUuid: qr1, syncUuid: 'b-1', fechaHoraLocal: new Date().toISOString() },
          { qrUuid: qr3, syncUuid: 'b-2', fechaHoraLocal: new Date().toISOString() },
          { qrUuid: 'uuid-inexistente', syncUuid: 'b-3', fechaHoraLocal: new Date().toISOString() },
        ],
      })
      .expect(200);

    const resultados = res.body as Array<{ index: number; resultado: string }>;
    expect(resultados).toHaveLength(4);
    expect(resultados[0]!.resultado).toBe('creado');
    expect(resultados[1]!.resultado).toBe('ya_existente');
    expect(resultados[2]!.resultado).toBe('creado');
    expect(resultados[3]!.resultado).toBe('error');
  });

  it('batch sobre un evento inexistente devuelve 404', async () => {
    const admin = await login('admin@test.com');
    await request(app)
      .post('/eventos/inexistente/asistencias/batch')
      .set(auth(admin.accessToken))
      .send({
        asistencias: [{ qrUuid: 'x', syncUuid: 'y', fechaHoraLocal: new Date().toISOString() }],
      })
      .expect(404);
  });
});

describe('Fase 5 — Permiso eventos.tomar_asistencia', () => {
  it('un usuario solo con eventos.tomar_asistencia registra asistencia pero recibe 403 fuera de eventos/asistencia', async () => {
    const admin = await login('admin@test.com');
    const tomador = await login('tomador@test.com');
    const evento = await crearEvento(admin.accessToken, {
      nombre: 'Evento Tomador',
      tipo: 'academico',
      horasOtorgadas: 2,
    });
    const qr = await qrAlumnoPorCorreo(admin.accessToken, 'alumno-2@test.com');

    const asistencia = await request(app)
      .post(`/eventos/${evento.id}/asistencias`)
      .set(auth(tomador.accessToken))
      .send({ qrUuid: qr, syncUuid: 'tom-1', fechaHoraLocal: new Date().toISOString() });
    expect([200, 201]).toContain(asistencia.status);

    await request(app).post('/eventos').set(auth(tomador.accessToken)).send({}).expect(403);
    await request(app).get('/alumnos').set(auth(tomador.accessToken)).expect(403);
  });
});

describe('Fase 5 — Horas extracurriculares con topes', () => {
  it('suma por tipo y aplica el tope configurado', async () => {
    const admin = await login('admin@test.com');
    const carreras = await request(app).get('/carreras').set(auth(admin.accessToken)).expect(200);
    const isi = (carreras.body as Array<{ id: string; nombre: string }>).find(
      (c) => c.nombre === 'Ingeniería en Sistemas',
    );

    // Alumno nuevo para no mezclarse con datos del seed.
    const email = `horas-${Date.now()}@test.com`;
    const creado = await request(app)
      .post('/usuarios')
      .set(auth(admin.accessToken))
      .send({
        email,
        nombre: 'Horas',
        apellidos: 'Test',
        roles: ['alumno'],
        carreraId: isi!.id,
        matricula: `H-${Date.now()}`,
      })
      .expect(201);
    const qr = (creado.body as { usuario: { alumno: { qrUuid: string } } }).usuario.alumno.qrUuid;

    const e1 = await crearEvento(admin.accessToken, {
      nombre: 'Académico 1',
      tipo: 'academico',
      horasOtorgadas: 10,
    });
    const e2 = await crearEvento(admin.accessToken, {
      nombre: 'Académico 2',
      tipo: 'academico',
      horasOtorgadas: 10,
    });
    for (const [i, evento] of [e1, e2].entries()) {
      await request(app)
        .post(`/eventos/${evento.id}/asistencias`)
        .set(auth(admin.accessToken))
        .send({ qrUuid: qr, syncUuid: `h-${i}`, fechaHoraLocal: new Date().toISOString() })
        .expect(201);
    }

    // Tope de 10 horas para académico.
    await prisma.configuracion.upsert({
      where: { clave: 'topeHorasPorTipo' },
      update: { valorJson: JSON.stringify({ deportivo: null, academico: 10, cultural: null }) },
      create: { clave: 'topeHorasPorTipo', valorJson: JSON.stringify({ academico: 10 }) },
    });

    const alumnoId = (creado.body as { usuario: { alumno: { userId: string } } }).usuario.alumno
      .userId;
    const horas = await request(app)
      .get(`/alumnos/${alumnoId}/horas-extracurriculares`)
      .set(auth(admin.accessToken))
      .expect(200);

    const academico = (
      horas.body.porTipo as Array<{
        tipo: string;
        horas: number;
        tope: number | null;
        horasAplicadas: number;
      }>
    ).find((p) => p.tipo === 'academico');
    expect(academico!.horas).toBe(20);
    expect(academico!.tope).toBe(10);
    expect(academico!.horasAplicadas).toBe(10);
    expect(horas.body.total).toBe(10);
  });
});

describe('Fase 5 — QR del alumno', () => {
  it('el propio alumno obtiene su QR PNG; un tutor de otra carrera recibe 403', async () => {
    const alumno = await login('alumno-1@test.com');
    const admin = await login('admin@test.com');
    const tutor2 = await login('tutor-2@test.com');

    const lista = await request(app)
      .get('/alumnos?q=alumno-1@test.com')
      .set(auth(admin.accessToken))
      .expect(200);
    const alumnoId = (lista.body.items as Array<{ id: string }>)[0]!.id;

    const qrRes = await request(app)
      .get(`/eventos/qr/${alumnoId}`)
      .set(auth(alumno.accessToken))
      .expect(200);
    expect(qrRes.headers['content-type']).toContain('image/png');

    await request(app).get(`/eventos/qr/${alumnoId}`).set(auth(tutor2.accessToken)).expect(403);
  });
});

describe('Fase 5 — Creación de eventos (alcance de Coordinador de Carrera)', () => {
  it('CC crea eventos de su carrera; 403 en otra carrera o facultad completa; Admin sí', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const carreras = await request(app).get('/carreras').set(auth(admin.accessToken)).expect(200);
    const isi = (carreras.body as Array<{ id: string; nombre: string }>).find(
      (c) => c.nombre === 'Ingeniería en Sistemas',
    );
    const redes = (carreras.body as Array<{ id: string; nombre: string }>).find(
      (c) => c.nombre === 'Redes y Telecomunicaciones',
    );

    await request(app)
      .post('/eventos')
      .set(auth(cc.accessToken))
      .send({
        ...rangoAncho(),
        nombre: 'CC ISI',
        tipo: 'academico',
        carreraId: isi!.id,
        horasOtorgadas: 1,
      })
      .expect(201);
    await request(app)
      .post('/eventos')
      .set(auth(cc.accessToken))
      .send({
        ...rangoAncho(),
        nombre: 'CC Redes',
        tipo: 'academico',
        carreraId: redes!.id,
        horasOtorgadas: 1,
      })
      .expect(403);
    await request(app)
      .post('/eventos')
      .set(auth(cc.accessToken))
      .send({
        ...rangoAncho(),
        nombre: 'CC Facultad',
        tipo: 'academico',
        carreraId: null,
        horasOtorgadas: 1,
      })
      .expect(403);
    await request(app)
      .post('/eventos')
      .set(auth(admin.accessToken))
      .send({
        ...rangoAncho(),
        nombre: 'Admin Facultad',
        tipo: 'academico',
        carreraId: null,
        horasOtorgadas: 1,
      })
      .expect(201);
  });
});

describe('Fase 5 — Configuración de topes (Admin)', () => {
  it('PUT /configuracion/topes-horas solo para Admin', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');

    const ok = await request(app)
      .put('/configuracion/topes-horas')
      .set(auth(admin.accessToken))
      .send({ academico: 30 })
      .expect(200);
    expect(ok.body.academico).toBe(30);

    await request(app)
      .put('/configuracion/topes-horas')
      .set(auth(cc.accessToken))
      .send({ academico: 30 })
      .expect(403);
  });
});

describe('Fase 5 — Roster de alumnos y refresh por body (app móvil)', () => {
  it('GET /eventos/:id/alumnos devuelve el roster con qrUuid al tomador de asistencia', async () => {
    const admin = await login('admin@test.com');
    const tomador = await login('tomador@test.com');
    const evento = await crearEvento(admin.accessToken, {
      nombre: 'Evento Roster',
      tipo: 'cultural',
      horasOtorgadas: 1,
      carreraId: null,
    });

    const res = await request(app)
      .get(`/eventos/${evento.id}/alumnos`)
      .set(auth(tomador.accessToken))
      .expect(200);
    const roster = res.body as Array<{ qrUuid: string; matricula: string }>;
    expect(Array.isArray(roster)).toBe(true);
    expect(roster.length).toBeGreaterThan(0);
    expect(roster[0]!.qrUuid).toBeTruthy();
  });

  it('el login devuelve refreshToken y /auth/refresh lo acepta por body (rotación)', async () => {
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: 'coord-general@test.com', password: PASSWORD })
      .expect(200);
    const refreshToken = (loginRes.body as { refreshToken: string }).refreshToken;
    expect(refreshToken).toBeTruthy();

    const r1 = await request(app).post('/auth/refresh').send({ refreshToken }).expect(200);
    expect(r1.body.accessToken).toBeTruthy();
    expect(r1.body.refreshToken).toBeTruthy();

    // El token usado ya fue rotado: no debe volver a servir.
    await request(app).post('/auth/refresh').send({ refreshToken }).expect(401);
  });

  it('el logout acepta el refreshToken por body y revoca la sesión', async () => {
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: 'tomador@test.com', password: PASSWORD })
      .expect(200);
    const refreshToken = (loginRes.body as { refreshToken: string }).refreshToken;

    await request(app).post('/auth/logout').send({ refreshToken }).expect(204);

    await request(app).post('/auth/refresh').send({ refreshToken }).expect(401);
  });
});
