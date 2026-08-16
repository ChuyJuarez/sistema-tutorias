import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

const PASSWORD = 'Test1234!';

async function login(email: string, password = PASSWORD): Promise<LoginResponse> {
  const res = await request(app).post('/auth/login').send({ email, password }).expect(200);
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

async function crearHistorial(
  token: string,
  body: { alumnoId: string; tipo: string; descripcion: string; nivelConfidencialidad?: string },
) {
  const res = await request(app)
    .post('/historial')
    .set(auth(token))
    .send({
      alumnoId: body.alumnoId,
      tipo: body.tipo,
      descripcion: body.descripcion,
      nivelConfidencialidad: body.nivelConfidencialidad ?? 'normal',
    })
    .expect(201);
  return res.body as { id: string; tipo: string; nivelConfidencialidad: string };
}

async function contarLogs(historialId: string, userId: string, accion: string): Promise<number> {
  return prisma.historialAccesoLog.count({ where: { historialId, userId, accion } });
}

describe('Fase 4 — Confidencialidad del historial psicológico', () => {
  it('El Tutor asignado puede leer un registro psicológico y queda log (no se deduplica)', async () => {
    const admin = await login('admin@test.com');
    const tutor1 = await login('tutor-1@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const psicologico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'psicologico',
      descripcion: 'Sesión de apoyo psicológico',
      nivelConfidencialidad: 'alto',
    });

    await request(app)
      .get(`/historial/${psicologico.id}`)
      .set(auth(tutor1.accessToken))
      .expect(200);
    await request(app)
      .get(`/historial/${psicologico.id}`)
      .set(auth(tutor1.accessToken))
      .expect(200);

    const logs = await contarLogs(psicologico.id, tutor1.user.id, 'ver');
    expect(logs).toBe(2);
  });

  it('Un Tutor NO asignado al alumno recibe 403 al leer el registro psicológico', async () => {
    const admin = await login('admin@test.com');
    const tutor2 = await login('tutor-2@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const psicologico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'psicologico',
      descripcion: 'Registro confidencial',
    });

    await request(app)
      .get(`/historial/${psicologico.id}`)
      .set(auth(tutor2.accessToken))
      .expect(403);
  });

  it('El Coordinador de Carrera del alumno puede leerlo y queda log; el alumno propio no', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const alumno = await login('alumno-1@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const psicologico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'psicologico',
      descripcion: 'Registro CC',
    });

    await request(app).get(`/historial/${psicologico.id}`).set(auth(cc.accessToken)).expect(200);
    expect(await contarLogs(psicologico.id, cc.user.id, 'ver')).toBe(1);

    await request(app)
      .get(`/historial/${psicologico.id}`)
      .set(auth(alumno.accessToken))
      .expect(403);
  });
});

describe('Fase 4 — Historial académico normal (acceso abierto en la carrera, sin log)', () => {
  it('Un tutor de la misma carrera (aunque no asignado) puede leerlo sin generar log', async () => {
    const admin = await login('admin@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    // Tutor de ISI sin alumnos asignados.
    const carreras = await request(app).get('/carreras').set(auth(admin.accessToken)).expect(200);
    const isi = (carreras.body as Array<{ id: string; nombre: string }>).find(
      (c) => c.nombre === 'Ingeniería en Sistemas',
    );
    const creado = await request(app)
      .post('/usuarios')
      .set(auth(admin.accessToken))
      .send({
        email: `tutor-libre-${Date.now()}@test.com`,
        nombre: 'Tutor',
        apellidos: 'Libre',
        roles: ['tutor'],
        carreraId: isi!.id,
      })
      .expect(201);
    const tutorLibre = await login(
      (creado.body as { usuario: { email: string } }).usuario.email,
      (creado.body as { contrasenaTemporal: string }).contrasenaTemporal,
    );

    const academico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'academico',
      descripcion: 'Calificaciones del semestre',
    });

    await request(app)
      .get(`/historial/${academico.id}`)
      .set(auth(tutorLibre.accessToken))
      .expect(200);
    expect(await contarLogs(academico.id, tutorLibre.user.id, 'ver')).toBe(0);
  });

  it('Un tutor de otra carrera recibe 403 para un registro normal; el alumno propio lo ve', async () => {
    const admin = await login('admin@test.com');
    const tutor2 = await login('tutor-2@test.com');
    const alumno = await login('alumno-1@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const academico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'academico',
      descripcion: 'Registro normal',
    });

    await request(app).get(`/historial/${academico.id}`).set(auth(tutor2.accessToken)).expect(403);
    await request(app).get(`/historial/${academico.id}`).set(auth(alumno.accessToken)).expect(200);
  });
});

describe('Fase 4 — Escritura y auditoría', () => {
  it('la descripción psicológica se cifra en reposo y se descifra al leerla', async () => {
    const admin = await login('admin@test.com');
    const tutor1 = await login('tutor-1@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');
    const textoSecreto = 'Detalle confidencial único';

    const psicologico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'psicologico',
      descripcion: textoSecreto,
      nivelConfidencialidad: 'alto',
    });

    const fila = await prisma.historialAlumno.findUnique({
      where: { id: psicologico.id },
      select: { descripcion: true, descripcionEncriptada: true },
    });
    expect(fila!.descripcionEncriptada).toBe(true);
    expect(fila!.descripcion).not.toContain(textoSecreto);
    expect(fila!.descripcion).toContain('enc:v1:');

    const leido = await request(app)
      .get(`/historial/${psicologico.id}`)
      .set(auth(tutor1.accessToken))
      .expect(200);
    expect(leido.body.descripcion).toBe(textoSecreto);
  });

  it('Un tutor no asignado no puede crear un registro psicológico para el alumno (403)', async () => {
    const admin = await login('admin@test.com');
    const tutor2 = await login('tutor-2@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    await request(app)
      .post('/historial')
      .set(auth(tutor2.accessToken))
      .send({ alumnoId: a1, tipo: 'psicologico', descripcion: 'Intento' })
      .expect(403);
  });

  it('Editar un registro sensible genera log con acción "editar"', async () => {
    const admin = await login('admin@test.com');
    const tutor1 = await login('tutor-1@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const psicologico = await crearHistorial(admin.accessToken, {
      alumnoId: a1,
      tipo: 'psicologico',
      descripcion: 'Para editar',
    });

    await request(app)
      .patch(`/historial/${psicologico.id}`)
      .set(auth(tutor1.accessToken))
      .send({ descripcion: 'Versión editada' })
      .expect(200);
    expect(await contarLogs(psicologico.id, tutor1.user.id, 'editar')).toBe(1);
  });

  it('Auditoría de accesos: solo Admin/Coordinador General (CC recibe 403)', async () => {
    const admin = await login('admin@test.com');
    const cc = await login('coord-isi@test.com');
    const a1 = await alumnoIdPorCorreo(admin.accessToken, 'alumno-1@test.com');

    const res = await request(app)
      .get(`/alumnos/${a1}/historial/auditoria`)
      .set(auth(admin.accessToken))
      .expect(200);
    expect(Array.isArray(res.body)).toBe(true);

    await request(app)
      .get(`/alumnos/${a1}/historial/auditoria`)
      .set(auth(cc.accessToken))
      .expect(403);
  });
});
