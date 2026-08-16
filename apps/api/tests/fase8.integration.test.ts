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

async function carreraId(token: string, nombre: string): Promise<string> {
  const res = await request(app).get('/carreras').set(auth(token)).expect(200);
  const c = (res.body as Array<{ id: string; nombre: string }>).find((x) => x.nombre === nombre);
  expect(c).toBeTruthy();
  return c!.id;
}

describe('Fase 8 — Dashboard global (Admin/Coordinador General)', () => {
  it('los números coinciden con consultas directas a la base', async () => {
    const admin = await login('admin@test.com');

    const [sesionesDB, alumnosDB, asistenciasDB] = await Promise.all([
      prisma.sesionTutoria.count(),
      prisma.alumno.count({ where: { estado: 'activo' } }),
      prisma.asistenciaEvento.count(),
    ]);
    // horas brutas = suma de horasOtorgadas de asistencias (joín con evento)
    const asistencias = await prisma.asistenciaEvento.findMany({
      select: { evento: { select: { horasOtorgadas: true } } },
    });
    const horasBrutas = asistencias.reduce((acc, a) => acc + a.evento.horasOtorgadas, 0);

    const res = await request(app)
      .get('/dashboard/global')
      .set(auth(admin.accessToken))
      .expect(200);

    expect(res.body.sesionesTotales).toBe(sesionesDB);
    expect(res.body.alumnosActivos).toBe(alumnosDB);
    expect(res.body.asistenciasEvento).toBe(asistenciasDB);
    expect(res.body.horasExtracurriculares).toBeCloseTo(horasBrutas, 2);
    expect(Array.isArray(res.body.alumnosPorCarrera)).toBe(true);
    expect(Array.isArray(res.body.avanceEncuestas)).toBe(true);
  });

  it('un Coordinador de Carrera solo ve su carrera (403 con otra)', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const isi = await carreraId(admin.accessToken, 'Ingeniería en Sistemas');
    const redes = await carreraId(admin.accessToken, 'Redes y Telecomunicaciones');

    const res = await request(app)
      .get(`/dashboard/global?carreraId=${isi}`)
      .set(auth(cc.accessToken))
      .expect(200);
    expect(
      res.body.alumnosPorCarrera.every((a: { carreraId: string }) => a.carreraId === isi),
    ).toBe(true);

    await request(app)
      .get(`/dashboard/global?carreraId=${redes}`)
      .set(auth(cc.accessToken))
      .expect(403);
  });
});

describe('Fase 8 — Dashboard Tutor y Alumno', () => {
  it('el tutor ve el resumen de sus alumnos asignados con alertas', async () => {
    const tutor = await login('tutor-1@test.com');
    const res = await request(app).get('/dashboard/tutor').set(auth(tutor.accessToken)).expect(200);

    expect(res.body.alumnosCount).toBe(2); // alumno-1 y alumno-2 del seed
    expect(res.body.alumnos.length).toBe(2);
    const a1 = res.body.alumnos.find((a: { matricula: string }) => a.matricula === '2024-001');
    expect(a1.ultimaSesion).toBeTruthy();
    expect(typeof a1.alerta).toBe('boolean');
    expect(res.body.sesionesTotales).toBeGreaterThanOrEqual(2);
  });

  it('un usuario sin perfil de tutor recibe 403', async () => {
    const alumno = await login('alumno-1@test.com');
    await request(app).get('/dashboard/tutor').set(auth(alumno.accessToken)).expect(403);
  });

  it('el alumno ve su resumen (horas, últimas sesiones, encuestas pendientes)', async () => {
    const alumno = await login('alumno-1@test.com');
    const res = await request(app)
      .get('/dashboard/alumno')
      .set(auth(alumno.accessToken))
      .expect(200);

    expect(res.body.alumnoId).toBeTruthy();
    expect(Array.isArray(res.body.horas.porTipo)).toBe(true);
    expect(Array.isArray(res.body.ultimasSesiones)).toBe(true);
    expect(res.body.ultimasSesiones.length).toBeGreaterThanOrEqual(1);
    expect(typeof res.body.encuestasPendientes).toBe('number');
  });
});

describe('Fase 8 — Exportaciones', () => {
  it('genera archivos .xlsx válidos (asistencias, horas, sesiones, encuestas)', async () => {
    const admin = await login('admin@test.com');
    const encuesta = await prisma.encuesta.findFirstOrThrow({ select: { id: true } });

    const cases: Array<[string, string]> = [
      ['/reportes/asistencias', 'asistencias'],
      ['/reportes/horas', 'horas'],
      ['/reportes/sesiones', 'sesiones'],
      [`/reportes/encuestas?encuestaId=${encuesta.id}`, 'encuestas'],
    ];
    for (const [path] of cases) {
      const res = await request(app)
        .get(path)
        .responseType('arraybuffer')
        .set(auth(admin.accessToken))
        .expect(200);
      expect(res.headers['content-type']).toContain('spreadsheetml');
      const buf = res.body as Buffer;
      expect(buf[0]).toBe(0x50); // 'P'
      expect(buf[1]).toBe(0x4b); // 'K' (zip/xlsx)
      expect(buf.length).toBeGreaterThan(100);
    }
  });

  it('genera un PDF válido por carrera', async () => {
    const admin = await login('admin@test.com');
    const isi = await carreraId(admin.accessToken, 'Ingeniería en Sistemas');

    const res = await request(app)
      .get(`/reportes/carrera.pdf?carreraId=${isi}`)
      .responseType('arraybuffer')
      .set(auth(admin.accessToken))
      .expect(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 4).toString('latin1')).toBe('%PDF');
  });

  it('un Coordinador de Carrera exporta su carrera pero no otra (403)', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const isi = await carreraId(admin.accessToken, 'Ingeniería en Sistemas');
    const redes = await carreraId(admin.accessToken, 'Redes y Telecomunicaciones');

    await request(app)
      .get(`/reportes/horas?carreraId=${isi}`)
      .set(auth(cc.accessToken))
      .expect(200);
    await request(app)
      .get(`/reportes/horas?carreraId=${redes}`)
      .set(auth(cc.accessToken))
      .expect(403);
  });

  it('un tutor no puede exportar reportes (403)', async () => {
    const tutor = await login('tutor-1@test.com');
    await request(app).get('/reportes/sesiones').set(auth(tutor.accessToken)).expect(403);
  });
});
