import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

const PASSWORD = 'Test1234!';
const TS = Date.now();

async function login(email: string): Promise<LoginResponse> {
  const res = await request(app).post('/auth/login').send({ email, password: PASSWORD }).expect(200);
  return res.body as LoginResponse;
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** Próxima fecha con el día de semana dado (0=DOM ... 6=SAB), en UTC a las 00:00. */
function proximoDia(weekday: number, desde: Date): Date {
  const d = new Date(desde);
  d.setUTCHours(0, 0, 0, 0);
  while (d.getUTCDay() !== weekday) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
}

/** Fija una fecha a una hora del día (UTC). */
function aHora(d: Date, hora: number): Date {
  const x = new Date(d);
  x.setUTCHours(hora, 0, 0, 0);
  return x;
}

let adminToken = '';
let alumno1Id = '';
let qrUuidAlumno1 = '';

async function horasAcademicas(token: string, alumnoId: string): Promise<number> {
  const res = await request(app)
    .get(`/alumnos/${alumnoId}/horas-extracurriculares`)
    .set(auth(token))
    .expect(200);
  const porTipo = res.body.porTipo as Array<{ tipo: string; horas: number }>;
  return porTipo.find((p) => p.tipo === 'academico')?.horas ?? 0;
}

beforeAll(async () => {
  adminToken = (await login('admin@test.com')).accessToken;
  const al = await request(app)
    .get('/alumnos?q=2024-001')
    .set(auth(adminToken))
    .expect(200);
  const a1 = (al.body.items as Array<{ id: string; qrUuid: string }>)[0]!;
  alumno1Id = a1.id;
  qrUuidAlumno1 = a1.qrUuid;
});

describe('Fase 13 — Eventos recurrentes (validación de día y una asistencia por día)', () => {
  it('registra asistencia en los días configurados, rechaza días no configurados y no duplica por día', async () => {
    const lunes = proximoDia(1, new Date()); // LUN
    const martes = new Date(lunes);
    martes.setUTCDate(martes.getUTCDate() + 1); // MAR
    const jueves = new Date(lunes);
    jueves.setUTCDate(jueves.getUTCDate() + 3); // JUE
    const fin = new Date(jueves);
    fin.setUTCHours(23, 59, 59, 999);

    const evento = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `Recurrente F13-${TS}`,
        tipo: 'academico',
        carreraId: null,
        fechaInicio: lunes.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 1.5,
        esRecurrente: true,
        diasSemana: ['LUN', 'JUE'],
      })
      .expect(201);

    const uuidLun = crypto.randomUUID();
    const uuidJue = crypto.randomUUID();

    // Lunes: válido -> creado.
    const lun = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: uuidLun,
        fechaHoraLocal: aHora(lunes, 10).toISOString(),
      })
      .expect(201);
    expect(lun.body.resultado).toBe('creado');

    // Jueves: válido -> creado.
    const jue = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: uuidJue,
        fechaHoraLocal: aHora(jueves, 10).toISOString(),
      })
      .expect(201);
    expect(jue.body.resultado).toBe('creado');

    // Martes: día no configurado -> dia_no_valido.
    const mar = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: aHora(martes, 10).toISOString(),
      })
      .expect(200);
    expect(mar.body.resultado).toBe('dia_no_valido');

    // Segundo escaneo del mismo alumno el mismo lunes (syncUuid distinto) -> ya_registrado_hoy.
    const repetido = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: aHora(lunes, 12).toISOString(),
      })
      .expect(200);
    expect(repetido.body.resultado).toBe('ya_registrado_hoy');

    // Reenvío del mismo syncUuid del lunes -> ya_existente (idempotencia Fase 5 intacta).
    const reenvio = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: uuidLun,
        fechaHoraLocal: aHora(lunes, 10).toISOString(),
      })
      .expect(200);
    expect(reenvio.body.resultado).toBe('ya_existente');

    // Solo deben existir 2 registros: lunes y jueves.
    const count = await prisma.asistenciaEvento.count({ where: { eventoId: evento.body.id } });
    expect(count).toBe(2);
  });

  it('el cálculo de horas suma por registro: dos días válidos = 2 × horasOtorgadas', async () => {
    const lunes = proximoDia(1, new Date());
    const jueves = new Date(lunes);
    jueves.setUTCDate(jueves.getUTCDate() + 3);
    const fin = new Date(jueves);
    fin.setUTCHours(23, 59, 59, 999);

    const antes = await horasAcademicas(adminToken, alumno1Id);

    const evento = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `Horas F13-${TS}`,
        tipo: 'academico',
        carreraId: null,
        fechaInicio: lunes.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 1.5,
        esRecurrente: true,
        diasSemana: ['LUN', 'JUE'],
      })
      .expect(201);

    await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: aHora(lunes, 10).toISOString(),
      })
      .expect(201);
    await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: aHora(jueves, 10).toISOString(),
      })
      .expect(201);

    const despues = await horasAcademicas(adminToken, alumno1Id);
    expect(despues - antes).toBeCloseTo(3, 2);
  });

  it('el endpoint batch devuelve por item los nuevos resultados (dia_no_valido y ya_registrado_hoy)', async () => {
    const lunes = proximoDia(1, new Date());
    const martes = new Date(lunes);
    martes.setUTCDate(martes.getUTCDate() + 1);
    const jueves = new Date(lunes);
    jueves.setUTCDate(jueves.getUTCDate() + 3);
    const fin = new Date(jueves);
    fin.setUTCHours(23, 59, 59, 999);

    const evento = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `Batch F13-${TS}`,
        tipo: 'academico',
        carreraId: null,
        fechaInicio: lunes.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 1,
        esRecurrente: true,
        diasSemana: ['LUN', 'JUE'],
      })
      .expect(201);

    const uuidLun = crypto.randomUUID();
    const res = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias/batch`)
      .set(auth(adminToken))
      .send({
        asistencias: [
          { qrUuid: qrUuidAlumno1, syncUuid: uuidLun, fechaHoraLocal: aHora(lunes, 10).toISOString() },
          { qrUuid: qrUuidAlumno1, syncUuid: crypto.randomUUID(), fechaHoraLocal: aHora(martes, 10).toISOString() },
          { qrUuid: qrUuidAlumno1, syncUuid: crypto.randomUUID(), fechaHoraLocal: aHora(lunes, 14).toISOString() },
        ],
      })
      .expect(200);

    const resultados = res.body as Array<{ index: number; resultado: string }>;
    const porIndex = new Map(resultados.map((r) => [r.index, r.resultado]));
    expect(porIndex.get(0)).toBe('creado');
    expect(porIndex.get(1)).toBe('dia_no_valido');
    expect(porIndex.get(2)).toBe('ya_registrado_hoy');
  });
});

describe('Fase 13 — Regresión: eventos no recurrentes', () => {
  it('un evento no recurrente se comporta igual que en Fase 5 (una asistencia por alumno)', async () => {
    const inicio = new Date(Date.now() - 86400000);
    const fin = new Date(Date.now() + 86400000);
    const evento = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `No recurrente F13-${TS}`,
        tipo: 'deportivo',
        carreraId: null,
        fechaInicio: inicio.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 2,
      })
      .expect(201);

    const primera = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: new Date().toISOString(),
      })
      .expect(201);
    expect(primera.body.resultado).toBe('creado');

    const segunda = await request(app)
      .post(`/eventos/${evento.body.id}/asistencias`)
      .set(auth(adminToken))
      .send({
        qrUuid: qrUuidAlumno1,
        syncUuid: crypto.randomUUID(),
        fechaHoraLocal: new Date().toISOString(),
      })
      .expect(200);
    expect(segunda.body.resultado).toBe('ya_existente');

    const count = await prisma.asistenciaEvento.count({ where: { eventoId: evento.body.id } });
    expect(count).toBe(1);
  });
});

describe('Fase 13 — Ocurrencias y horasOtorgadas', () => {
  it('GET /eventos/:id/ocurrencias devuelve solo los días configurados en orden', async () => {
    const lunes = proximoDia(1, new Date());
    const jueves = new Date(lunes);
    jueves.setUTCDate(jueves.getUTCDate() + 3);
    const fin = new Date(jueves);
    fin.setUTCHours(23, 59, 59, 999);

    const evento = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `Ocurrencias F13-${TS}`,
        tipo: 'cultural',
        carreraId: null,
        fechaInicio: lunes.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 1,
        esRecurrente: true,
        diasSemana: ['JUE', 'LUN'],
      })
      .expect(201);

    const res = await request(app)
      .get(`/eventos/${evento.body.id}/ocurrencias`)
      .set(auth(adminToken))
      .expect(200);

    const ocurrencias = res.body as Array<{ fecha: string; diaSemana: string }>;
    expect(ocurrencias.length).toBe(2);
    expect(ocurrencias[0]!.diaSemana).toBe('LUN');
    expect(ocurrencias[1]!.diaSemana).toBe('JUE');
    // Un evento no recurrente no tiene ocurrencias.
    const noRec = await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `NoRec Ocurrencias F13-${TS}`,
        tipo: 'cultural',
        carreraId: null,
        fechaInicio: lunes.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 1,
      })
      .expect(201);
    const vacio = await request(app)
      .get(`/eventos/${noRec.body.id}/ocurrencias`)
      .set(auth(adminToken))
      .expect(200);
    expect((vacio.body as unknown[]).length).toBe(0);
  });

  it('el esquema acepta horas normales (1, 1.5, 2, 3) y rechaza menores a 0.25', async () => {
    const inicio = new Date();
    const fin = new Date(Date.now() + 86400000);
    for (const horas of [1, 1.5, 2, 3]) {
      await request(app)
        .post('/eventos')
        .set(auth(adminToken))
        .send({
          nombre: `Horas ${horas} F13-${TS}`,
          tipo: 'academico',
          carreraId: null,
          fechaInicio: inicio.toISOString(),
          fechaFin: fin.toISOString(),
          horasOtorgadas: horas,
        })
        .expect(201);
    }
    await request(app)
      .post('/eventos')
      .set(auth(adminToken))
      .send({
        nombre: `Horas inválidas F13-${TS}`,
        tipo: 'academico',
        carreraId: null,
        fechaInicio: inicio.toISOString(),
        fechaFin: fin.toISOString(),
        horasOtorgadas: 0.1,
      })
      .expect(400);
  });
});
