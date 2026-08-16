import type { LoginResponse, UsuarioAdmin } from '@sistema-tutorias/shared';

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

async function adminToken(): Promise<string> {
  return (await login('admin@test.com')).accessToken;
}

async function obtenerCarreraId(nombre: string): Promise<string> {
  const token = await adminToken();
  const res = await request(app).get('/carreras').set(auth(token)).expect(200);
  const carrera = (res.body as Array<{ id: string; nombre: string }>).find(
    (c) => c.nombre === nombre,
  );
  expect(carrera).toBeTruthy();
  return carrera!.id;
}

describe('Fase 2 — Carreras', () => {
  it('crea, edita y desactiva una carrera (Admin)', async () => {
    const token = await adminToken();
    const nombre = `Ingeniería de Prueba ${Date.now()}`;

    const creada = await request(app)
      .post('/carreras')
      .set(auth(token))
      .send({ nombre, facultad: 'Facultad de Prueba' })
      .expect(201);

    const editada = await request(app)
      .patch(`/carreras/${creada.body.id}`)
      .set(auth(token))
      .send({ facultad: 'Facultad Renombrada' })
      .expect(200);
    expect(editada.body.facultad).toBe('Facultad Renombrada');

    const desactivada = await request(app)
      .post(`/carreras/${creada.body.id}/desactivar`)
      .set(auth(token))
      .expect(200);
    expect(desactivada.body.activa).toBe(false);
  });

  it('un Coordinador de Carrera no puede crear carreras (403)', async () => {
    const cc = await login('coord-isi@test.com');
    await request(app)
      .post('/carreras')
      .set(auth(cc.accessToken))
      .send({ nombre: 'No Autorizada', facultad: 'X' })
      .expect(403);
  });
});

describe('Fase 2 — Coordinador único por carrera', () => {
  it('rechaza asignar un segundo coordinador sin remover al primero', async () => {
    const token = await adminToken();
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');

    // coord-isi ya coordina ISI (seed); intentar asignar a coord-redes debe dar 409.
    const coordRedesId = (await login('coord-redes@test.com')).user.id;
    await request(app)
      .post(`/carreras/${carreraId}/coordinador`)
      .set(auth(token))
      .send({ userId: coordRedesId })
      .expect(409);

    // Remover al coordinador actual y ahora sí asignar otro.
    await request(app).delete(`/carreras/${carreraId}/coordinador`).set(auth(token)).expect(200);
    const asignado = await request(app)
      .post(`/carreras/${carreraId}/coordinador`)
      .set(auth(token))
      .send({ userId: coordRedesId })
      .expect(200);
    expect(asignado.body.coordinadorUserId).toBe(coordRedesId);

    // Restaurar el coordinador original (coord-isi) para no romper otros tests.
    await request(app).delete(`/carreras/${carreraId}/coordinador`).set(auth(token)).expect(200);
    const coordIsiId = (await login('coord-isi@test.com')).user.id;
    await request(app)
      .post(`/carreras/${carreraId}/coordinador`)
      .set(auth(token))
      .send({ userId: coordIsiId })
      .expect(200);
  });
});

describe('Fase 2 — Usuarios (alta, roles, carrera)', () => {
  it('Admin crea un alumno con rol alumno, carrera, matrícula y qrUuid', async () => {
    const token = await adminToken();
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');
    const email = `alumno-nuevo-${Date.now()}@test.com`;

    const res = await request(app)
      .post('/usuarios')
      .set(auth(token))
      .send({
        email,
        nombre: 'Nuevo',
        apellidos: 'Alumno',
        roles: ['alumno'],
        carreraId,
        matricula: `M-${Date.now()}`,
        semestreInicial: 2,
      })
      .expect(201);

    const body = res.body as { usuario: UsuarioAdmin; contrasenaTemporal: string };
    expect(body.contrasenaTemporal).toBeTruthy();
    expect(body.usuario.alumno?.qrUuid).toBeTruthy();
    expect(body.usuario.alumno?.semestre).toBe(2);

    // El alumno puede iniciar sesión con la contraseña temporal y debe cambiarla.
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email, password: body.contrasenaTemporal })
      .expect(200);
    expect(loginRes.body.user.debeCambiarPassword).toBe(true);
    expect(loginRes.body.user.roles.map((r: { nombre: string }) => r.nombre)).toContain('alumno');
  });

  it('Un Coordinador de Carrera crea un tutor de su carrera (201)', async () => {
    const cc = await login('coord-isi@test.com');
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');
    const email = `tutor-cc-${Date.now()}@test.com`;

    await request(app)
      .post('/usuarios')
      .set(auth(cc.accessToken))
      .send({ email, nombre: 'Tutor', apellidos: 'CC', roles: ['tutor'], carreraId })
      .expect(201);
  });

  it('Un Coordinador de Carrera no puede crear usuarios de otra carrera (403)', async () => {
    const cc = await login('coord-isi@test.com');
    const otraCarrera = await obtenerCarreraId('Redes y Telecomunicaciones');
    await request(app)
      .post('/usuarios')
      .set(auth(cc.accessToken))
      .send({
        email: `otra-${Date.now()}@test.com`,
        nombre: 'Otra',
        apellidos: 'Carrera',
        roles: ['tutor'],
        carreraId: otraCarrera,
      })
      .expect(403);
  });

  it('Un Coordinador de Carrera no puede crear usuarios con rol admin (403)', async () => {
    const cc = await login('coord-isi@test.com');
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');
    await request(app)
      .post('/usuarios')
      .set(auth(cc.accessToken))
      .send({
        email: `admin-cc-${Date.now()}@test.com`,
        nombre: 'Admin',
        apellidos: 'No',
        roles: ['admin'],
        carreraId,
      })
      .expect(403);
  });

  it('Un Coordinador de Carrera solo ve usuarios de su carrera', async () => {
    const cc = await login('coord-isi@test.com');
    const res = await request(app).get('/usuarios').set(auth(cc.accessToken)).expect(200);

    const items = res.body.items as Array<{ carrera: { nombre: string } | null }>;
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.carrera?.nombre).toBe('Ingeniería en Sistemas');
    }
  });

  it('Un Coordinador de Carrera no puede editar un usuario de otra carrera (403)', async () => {
    const cc = await login('coord-isi@test.com');
    const coordRedesId = (await login('coord-redes@test.com')).user.id;
    await request(app)
      .patch(`/usuarios/${coordRedesId}`)
      .set(auth(cc.accessToken))
      .send({ nombre: 'Intento' })
      .expect(403);
  });
});

describe('Fase 2 — Alumnos: detalle, edición y asignación de tutor', () => {
  it('El detalle del alumno expone su qrUuid', async () => {
    const token = await adminToken();
    const res = await request(app).get('/alumnos?q=alumno-1@test.com').set(auth(token)).expect(200);
    const alumno = (res.body.items as Array<{ id: string; qrUuid: string }>)[0]!;
    expect(alumno.qrUuid).toBeTruthy();

    const detalle = await request(app).get(`/alumnos/${alumno.id}`).set(auth(token)).expect(200);
    expect(detalle.body.qrUuid).toBe(alumno.qrUuid);
  });

  it('Un Tutor recibe 403 al intentar PATCH /alumnos/:id aunque sea su tutorado', async () => {
    const tutor = await login('tutor-1@test.com');
    const token = await adminToken();
    const res = await request(app).get('/alumnos?q=alumno-1@test.com').set(auth(token)).expect(200);
    const alumnoId = (res.body.items as Array<{ id: string }>)[0]!.id;

    await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(tutor.accessToken))
      .send({ nombre: 'No' })
      .expect(403);
  });

  it('Asigna un tutor a un alumno de la misma carrera y rechaza uno de otra', async () => {
    const cc = await login('coord-isi@test.com');
    const token = await adminToken();

    const alumnoRes = await request(app)
      .get('/alumnos?q=alumno-1@test.com')
      .set(auth(token))
      .expect(200);
    const alumnoId = (alumnoRes.body.items as Array<{ id: string }>)[0]!.id;
    const tutor1Id = (await login('tutor-1@test.com')).user.id;
    const tutor2Id = (await login('tutor-2@test.com')).user.id;

    const ok = await request(app)
      .post(`/alumnos/${alumnoId}/asignar-tutor`)
      .set(auth(cc.accessToken))
      .send({ tutorUserId: tutor1Id })
      .expect(200);
    expect(ok.body.tutor?.id).toBe(tutor1Id);

    // tutor-2 pertenece a Redes -> mismo endpoint debe fallar.
    await request(app)
      .post(`/alumnos/${alumnoId}/asignar-tutor`)
      .set(auth(cc.accessToken))
      .send({ tutorUserId: tutor2Id })
      .expect(400);
  });

  it('Coordinador de Carrera edita un alumno de su carrera y no de otra', async () => {
    const cc = await login('coord-isi@test.com');
    const token = await adminToken();

    const alumnoRes = await request(app)
      .get('/alumnos?q=alumno-1@test.com')
      .set(auth(token))
      .expect(200);
    const alumnoId = (alumnoRes.body.items as Array<{ id: string }>)[0]!.id;

    const editado = await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(cc.accessToken))
      .send({ estado: 'baja' })
      .expect(200);
    expect(editado.body.estado).toBe('baja');

    // Restaurar estado para no afectar el test de avance de semestre.
    await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(cc.accessToken))
      .send({ estado: 'activo' })
      .expect(200);

    const alumno3Res = await request(app)
      .get('/alumnos?q=alumno-3@test.com')
      .set(auth(token))
      .expect(200);
    const alumno3Id = (alumno3Res.body.items as Array<{ id: string }>)[0]!.id;
    await request(app)
      .patch(`/alumnos/${alumno3Id}`)
      .set(auth(cc.accessToken))
      .send({ nombre: 'Intento' })
      .expect(403);
  });

  it('El semestre solo se edita manualmente con Admin + flag explícito', async () => {
    const token = await adminToken();
    const res = await request(app).get('/alumnos?q=alumno-2@test.com').set(auth(token)).expect(200);
    const alumnoId = (res.body.items as Array<{ id: string }>)[0]!.id;

    await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(token))
      .send({ semestre: 9 })
      .expect(403);

    const ok = await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(token))
      .send({ semestre: 9, permitirEdicionManualSemestre: true })
      .expect(200);
    expect(ok.body.semestre).toBe(9);

    await request(app)
      .patch(`/alumnos/${alumnoId}`)
      .set(auth(token))
      .send({ semestre: 5, permitirEdicionManualSemestre: true })
      .expect(200);
  });
});

describe('Fase 2 — Periodos académicos y avance de semestre', () => {
  it('crea un periodo, lo activa (incrementa semestre) y es idempotente', async () => {
    const token = await adminToken();
    const nombre = `Periodo ${Date.now()}`;

    const creado = await request(app)
      .post('/periodos')
      .set(auth(token))
      .send({
        nombre,
        fechaInicio: '2026-01-01T00:00:00.000Z',
        fechaFin: '2026-12-31T00:00:00.000Z',
      })
      .expect(201);
    expect(creado.body.estado).toBe('planeado');

    const activos = await prisma.alumno.count({ where: { estado: 'activo' } });
    const alumno1 = await prisma.alumno.findUniqueOrThrow({
      where: { matricula: '2024-001' },
    });
    const semestreAntes = alumno1.semestre;

    const activado = await request(app)
      .post(`/periodos/${creado.body.id}/activar`)
      .set(auth(token))
      .expect(200);
    expect(activado.body.actualizados).toBe(activos);
    expect(activado.body.periodo.estado).toBe('activo');

    const despues = await prisma.alumno.findUniqueOrThrow({ where: { matricula: '2024-001' } });
    expect(despues.semestre).toBe(semestreAntes + 1);

    // Idempotencia: llamar de nuevo no incrementa.
    const otraVez = await request(app)
      .post(`/periodos/${creado.body.id}/activar`)
      .set(auth(token))
      .expect(200);
    expect(otraVez.body.actualizados).toBe(0);
    const final = await prisma.alumno.findUniqueOrThrow({ where: { matricula: '2024-001' } });
    expect(final.semestre).toBe(semestreAntes + 1);
  });

  it('Un Coordinador de Carrera no puede gestionar periodos (403)', async () => {
    const cc = await login('coord-isi@test.com');
    await request(app)
      .post('/periodos')
      .set(auth(cc.accessToken))
      .send({
        nombre: `Periodo CC ${Date.now()}`,
        fechaInicio: '2026-01-01T00:00:00.000Z',
        fechaFin: '2026-12-31T00:00:00.000Z',
      })
      .expect(403);
  });
});

describe('Fase 2 — Importación masiva de alumnos', () => {
  it('importa filas válidas e inválidas mezcladas sin abortar el lote', async () => {
    const token = await adminToken();
    const email1 = `import-ana-${Date.now()}@test.com`;
    const email2 = `import-luis-${Date.now()}@test.com`;
    const csv = [
      'nombre,apellidos,correo,matricula,semestreInicial,carrera',
      `Ana,Import,${email1},IMP-A-${Date.now()},1,Ingeniería en Sistemas`,
      ',Invalido,inv@test.com,IMP-B,1,Ingeniería en Sistemas',
      `Luis,Import,${email2},IMP-C-${Date.now()},2,Redes y Telecomunicaciones`,
      `Maria,Import,${email1},IMP-D-${Date.now()},1,Ingeniería en Sistemas`,
    ].join('\n');

    const res = await request(app)
      .post('/alumnos/importar')
      .set(auth(token))
      .attach('archivo', Buffer.from(csv, 'utf8'), {
        filename: 'alumnos.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    const body = res.body as {
      resumen: {
        creados: Array<{ correo: string; contrasenaTemporal: string }>;
        errores: Array<{ fila: number; motivo: string }>;
      };
      resultadoId: string;
    };
    expect(body.resumen.creados.length).toBe(2);
    expect(body.resumen.errores.length).toBe(2);
    expect(body.resultadoId).toBeTruthy();

    // Cada alumno creado inicia sesión con su contraseña temporal (debe cambiarla).
    for (const creado of body.resumen.creados) {
      const loginRes = await request(app)
        .post('/auth/login')
        .send({ email: creado.correo, password: creado.contrasenaTemporal })
        .expect(200);
      expect(loginRes.body.user.debeCambiarPassword).toBe(true);
    }
  });

  it('Un Coordinador de Carrera importa alumnos forzando su propia carrera', async () => {
    const cc = await login('coord-isi@test.com');
    const token = await adminToken();
    const email = `import-cc-${Date.now()}@test.com`;
    const csv = [
      'nombre,apellidos,correo,matricula,semestreInicial,carrera',
      `CC,Import,${email},IMP-CC-${Date.now()},1,Redes y Telecomunicaciones`,
    ].join('\n');

    const res = await request(app)
      .post('/alumnos/importar')
      .set(auth(cc.accessToken))
      .attach('archivo', Buffer.from(csv, 'utf8'), {
        filename: 'alumnos.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    const body = res.body as { resumen: { creados: Array<{ correo: string }> } };
    expect(body.resumen.creados.length).toBe(1);

    // El alumno quedó en la carrera del coordinador (ISI), no en la del CSV.
    const alumnos = await request(app).get(`/alumnos?q=${email}`).set(auth(token)).expect(200);
    const alumno = (alumnos.body.items as Array<{ carrera: { nombre: string } }>)[0]!;
    expect(alumno.carrera.nombre).toBe('Ingeniería en Sistemas');
  });
});

describe('Fase 2 — Restablecimiento de contraseña', () => {
  it('Admin restablece la contraseña de un usuario (login previo deja de funcionar)', async () => {
    const token = await adminToken();
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');
    const email = `reset-admin-${Date.now()}@test.com`;

    const creado = await request(app)
      .post('/usuarios')
      .set(auth(token))
      .send({
        email,
        nombre: 'Reset',
        apellidos: 'Admin',
        roles: ['tutor'],
        carreraId,
      })
      .expect(201);
    const tempInicial = (creado.body as { contrasenaTemporal: string }).contrasenaTemporal;
    const userId = (creado.body as { usuario: { id: string } }).usuario.id;

    const res = await request(app)
      .post(`/usuarios/${userId}/restablecer-password`)
      .set(auth(token))
      .expect(200);
    const { contrasenaTemporal } = res.body as { contrasenaTemporal: string };
    expect(contrasenaTemporal).toBeTruthy();

    await request(app).post('/auth/login').send({ email, password: tempInicial }).expect(401);
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email, password: contrasenaTemporal })
      .expect(200);
    expect(loginRes.body.user.debeCambiarPassword).toBe(true);

    const logCount = await prisma.passwordResetLog.count({ where: { userId } });
    expect(logCount).toBeGreaterThan(0);
  });

  it('Coordinador de Carrera restablece la contraseña de su carrera y recibe 403 con otra', async () => {
    const cc = await login('coord-isi@test.com');
    const token = await adminToken();
    const carreraId = await obtenerCarreraId('Ingeniería en Sistemas');
    const email = `reset-cc-${Date.now()}@test.com`;

    const creado = await request(app)
      .post('/usuarios')
      .set(auth(token))
      .send({ email, nombre: 'Reset', apellidos: 'CC', roles: ['tutor'], carreraId })
      .expect(201);
    const userId = (creado.body as { usuario: { id: string } }).usuario.id;

    const res = await request(app)
      .post(`/usuarios/${userId}/restablecer-password`)
      .set(auth(cc.accessToken))
      .expect(200);
    expect((res.body as { contrasenaTemporal: string }).contrasenaTemporal).toBeTruthy();

    // tutor-2 es de Redes: coord-isi (ISI) debe recibir 403.
    const tutor2Id = (await login('tutor-2@test.com')).user.id;
    await request(app)
      .post(`/usuarios/${tutor2Id}/restablecer-password`)
      .set(auth(cc.accessToken))
      .expect(403);
  });
});

describe('Fase 2 — Cambio de contraseña propia (política)', () => {
  it('rechaza contraseñas que no cumplen la política (mayúscula y número)', async () => {
    const { accessToken } = await login('alumno-1@test.com');
    await request(app)
      .patch('/auth/password')
      .set(auth(accessToken))
      .send({ passwordActual: PASSWORD, passwordNueva: 'solo-minusculas' })
      .expect(400);
    await request(app)
      .patch('/auth/password')
      .set(auth(accessToken))
      .send({ passwordActual: PASSWORD, passwordNueva: '12345678' })
      .expect(400);
  });
});
