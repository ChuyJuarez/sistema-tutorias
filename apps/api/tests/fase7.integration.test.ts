import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';

const PASSWORD = 'Test1234!';

const SCHEMA = [
  {
    id: 'q1',
    tipo: 'opcion_multiple',
    titulo: '¿Rango de ingreso?',
    opciones: ['A', 'B', 'C'],
    requerida: true,
  },
  { id: 'q2', tipo: 'escala', titulo: 'Nivel de satisfacción', min: 1, max: 5, requerida: true },
  { id: 'q3', tipo: 'numerico', titulo: 'Personas en el hogar', min: 1, max: 10, requerida: false },
  { id: 'q4', tipo: 'texto', titulo: 'Comentarios', requerida: false },
];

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

async function crearEncuesta(
  token: string,
  body: { titulo: string; alcance?: string; carreraId?: string | null },
) {
  const res = await request(app)
    .post('/encuestas')
    .set(auth(token))
    .send({
      titulo: body.titulo,
      descripcion: 'Encuesta de prueba',
      schema: SCHEMA,
      alcance: body.alcance ?? 'facultad',
      carreraId: body.carreraId ?? null,
      fechaInicio: '2026-01-01T00:00:00.000Z',
      fechaFin: '2030-12-31T00:00:00.000Z',
    })
    .expect(201);
  return res.body as { id: string };
}

async function obtenerCarreraId(token: string, nombre: string): Promise<string> {
  const res = await request(app).get('/carreras').set(auth(token)).expect(200);
  const c = (res.body as Array<{ id: string; nombre: string }>).find((x) => x.nombre === nombre);
  expect(c).toBeTruthy();
  return c!.id;
}

describe('Fase 7 — Respuesta de encuestas', () => {
  it('un alumno no puede responder dos veces la misma encuesta (409)', async () => {
    const admin = await login('admin@test.com');
    const alumno = await login('alumno-1@test.com');
    const encuesta = await crearEncuesta(admin.accessToken, { titulo: `Socio ${Date.now()}` });

    // Aparece en /activas antes de responder.
    const activas = await request(app)
      .get('/encuestas/activas')
      .set(auth(alumno.accessToken))
      .expect(200);
    expect((activas.body as Array<{ id: string }>).some((e) => e.id === encuesta.id)).toBe(true);

    const resOk = await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'A', q2: 4, q3: 3, q4: 'ok' } })
      .expect(200);
    expect(resOk.body.message).toBeTruthy();

    // Segundo intento -> 409.
    await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'B', q2: 5, q3: 2 } })
      .expect(409);

    // Ya no aparece en /activas.
    const activas2 = await request(app)
      .get('/encuestas/activas')
      .set(auth(alumno.accessToken))
      .expect(200);
    expect((activas2.body as Array<{ id: string }>).some((e) => e.id === encuesta.id)).toBe(false);
  });

  it('valida preguntas obligatorias y tipos (400)', async () => {
    const admin = await login('admin@test.com');
    // alumno-3 (su contraseña no es modificada por otros tests).
    const alumno = await login('alumno-3@test.com');
    const encuesta = await crearEncuesta(admin.accessToken, { titulo: `Socio ${Date.now()}` });

    // Falta q2 (obligatoria).
    const resFalta = await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'A' } })
      .expect(400);
    expect(
      (resFalta.body.details as Array<{ preguntaId: string }>).some((e) => e.preguntaId === 'q2'),
    ).toBe(true);

    // Opción inválida en q1.
    await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'Z', q2: 4 } })
      .expect(400);
  });
});

describe('Fase 7 — Resultados agregados y detalle', () => {
  it('los resultados agregados nunca incluyen datos identificables', async () => {
    const admin = await login('admin@test.com');
    const alumno = await login('alumno-3@test.com');
    const encuesta = await crearEncuesta(admin.accessToken, { titulo: `Socio ${Date.now()}` });

    await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'A', q2: 5, q3: 2 } })
      .expect(200);

    const res = await request(app)
      .get(`/encuestas/${encuesta.id}/resultados`)
      .set(auth(admin.accessToken))
      .expect(200);

    const texto = JSON.stringify(res.body);
    expect(texto).not.toMatch(/matricula|alumnoId|apellidos|correo/i);
    expect(res.body.encuesta.totalRespuestas).toBe(1);
    const q1 = (
      res.body.preguntas as Array<{ preguntaId: string; distribucion: Record<string, number> }>
    ).find((p) => p.preguntaId === 'q1');
    expect(q1!.distribucion).toEqual({ A: 1 });
  });

  it('el detalle individual solo es accesible por Admin/Coordinador General (CC recibe 403)', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const encuesta = await crearEncuesta(admin.accessToken, { titulo: `Socio ${Date.now()}` });

    const detalleAdmin = await request(app)
      .get(`/encuestas/${encuesta.id}/resultados/detalle`)
      .set(auth(admin.accessToken))
      .expect(200);
    expect(Array.isArray(detalleAdmin.body)).toBe(true);

    await request(app)
      .get(`/encuestas/${encuesta.id}/resultados/detalle`)
      .set(auth(cc.accessToken))
      .expect(403);
  });

  it('Coordinador de Carrera ve resultados de su carrera pero no de una encuesta de facultad', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const isiId = await obtenerCarreraId(admin.accessToken, 'Ingeniería en Sistemas');

    const carreraEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Carrera ${Date.now()}`,
      alcance: 'carrera',
      carreraId: isiId,
    });
    await request(app)
      .get(`/encuestas/${carreraEncuesta.id}/resultados`)
      .set(auth(cc.accessToken))
      .expect(200);

    const facultadEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Facultad ${Date.now()}`,
    });
    await request(app)
      .get(`/encuestas/${facultadEncuesta.id}/resultados`)
      .set(auth(cc.accessToken))
      .expect(403);
  });
});

describe('Fase 7 — Indicadores socioeconómicos', () => {
  it('devuelve encuestas con agregados por carrera/facultad', async () => {
    const admin = await login('admin@test.com');
    const alumno = await login('alumno-1@test.com');
    const encuesta = await crearEncuesta(admin.accessToken, { titulo: `Socio ${Date.now()}` });

    await request(app)
      .post(`/encuestas/${encuesta.id}/respuestas`)
      .set(auth(alumno.accessToken))
      .send({ respuestas: { q1: 'B', q2: 4, q3: 4 } })
      .expect(200);

    const res = await request(app)
      .get('/indicadores/socioeconomicos')
      .set(auth(admin.accessToken))
      .expect(200);

    const fila = (res.body.encuestas as Array<{ encuestaId: string }>).find(
      (e) => e.encuestaId === encuesta.id,
    );
    expect(fila).toBeTruthy();
  });

  it('un Coordinador de Carrera solo ve indicadores de encuestas de su carrera', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const isiId = await obtenerCarreraId(admin.accessToken, 'Ingeniería en Sistemas');

    const carreraEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Carrera ${Date.now()}`,
      alcance: 'carrera',
      carreraId: isiId,
    });
    const facultadEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Facultad ${Date.now()}`,
    });

    const res = await request(app)
      .get('/indicadores/socioeconomicos')
      .set(auth(cc.accessToken))
      .expect(200);
    const ids = (res.body.encuestas as Array<{ encuestaId: string }>).map((e) => e.encuestaId);
    expect(ids).toContain(carreraEncuesta.id);
    expect(ids).not.toContain(facultadEncuesta.id);
  });

  it('GET /encuestas/resultados lista solo lo que el rol puede ver', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const isiId = await obtenerCarreraId(admin.accessToken, 'Ingeniería en Sistemas');

    const carreraEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Carrera ${Date.now()}`,
      alcance: 'carrera',
      carreraId: isiId,
    });
    const facultadEncuesta = await crearEncuesta(admin.accessToken, {
      titulo: `Facultad ${Date.now()}`,
    });

    const resCC = await request(app)
      .get('/encuestas/resultados')
      .set(auth(cc.accessToken))
      .expect(200);
    const idsCC = (resCC.body as Array<{ id: string }>).map((e) => e.id);
    expect(idsCC).toContain(carreraEncuesta.id);
    expect(idsCC).not.toContain(facultadEncuesta.id);

    const resAdmin = await request(app)
      .get('/encuestas/resultados')
      .set(auth(admin.accessToken))
      .expect(200);
    const idsAdmin = (resAdmin.body as Array<{ id: string }>).map((e) => e.id);
    expect(idsAdmin).toContain(carreraEncuesta.id);
    expect(idsAdmin).toContain(facultadEncuesta.id);
  });
});
