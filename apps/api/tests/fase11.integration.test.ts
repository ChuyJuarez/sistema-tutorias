import type { LoginResponse } from '@sistema-tutorias/shared';

import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

const PASSWORD = 'Test1234!';
const TS = Date.now();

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

let adminToken = '';
let cgToken = '';
let ccIsiToken = '';
let tutor1Token = '';
let alumno1Token = '';

let isiId = '';
let redesId = '';
let periodoId = '';

let materiaIsi: { id: string; nombre: string } = { id: '', nombre: '' };
let materiaIsi2: { id: string; nombre: string } = { id: '', nombre: '' };
let materiaRedes: { id: string; nombre: string } = { id: '', nombre: '' };
let materiaCalculoIsi = '';
let materiaCalculoRedes = '';

async function alumnoIdPorMatricula(token: string, matricula: string): Promise<string> {
  const res = await request(app).get(`/alumnos?q=${matricula}`).set(auth(token)).expect(200);
  const a = (res.body.items as Array<{ id: string }>)[0];
  expect(a).toBeTruthy();
  return a!.id;
}

beforeAll(async () => {
  const admin = await login('admin@test.com');
  adminToken = admin.accessToken;
  cgToken = (await login('coord-general@test.com')).accessToken;
  ccIsiToken = (await login('coord-isi@test.com')).accessToken;
  tutor1Token = (await login('tutor-1@test.com')).accessToken;
  alumno1Token = (await login('alumno-1@test.com')).accessToken;

  isiId = await carreraId(adminToken, 'Ingeniería en Sistemas');
  redesId = await carreraId(adminToken, 'Redes y Telecomunicaciones');

  const periodos = await request(app).get('/periodos').set(auth(adminToken)).expect(200);
  periodoId = (periodos.body as Array<{ id: string; nombre: string }>).find(
    (p) => p.nombre === '2026-A',
  )!.id;

  const crearMateria = async (carrera: string, nombre: string) => {
    const res = await request(app)
      .post(`/carreras/${carrera}/materias`)
      .set(auth(adminToken))
      .send({ nombre })
      .expect(201);
    return res.body as { id: string; nombre: string };
  };

  materiaIsi = await crearMateria(isiId, `Cálculo F11-${TS}`);
  materiaIsi2 = await crearMateria(isiId, `Álgebra F11-${TS}`);
  materiaRedes = await crearMateria(redesId, `Redes Avanzadas F11-${TS}`);
  materiaCalculoIsi = (await crearMateria(isiId, `Cálculo I F11-${TS}`)).id;
  materiaCalculoRedes = (await crearMateria(redesId, `Cálculo I F11-${TS}`)).id;
});

describe('Fase 11 — Materias', () => {
  it('un Coordinador de Carrera crea materias de su carrera y recibe 403 con otra', async () => {
    const creada = await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(ccIsiToken))
      .send({ nombre: `Materia CC F11-${TS}`, nombreMaestroEncargado: 'Prof. Pérez' })
      .expect(201);
    expect(creada.body.carreraId).toBe(isiId);
    expect(creada.body.nombreMaestroEncargado).toBe('Prof. Pérez');

    await request(app)
      .post(`/carreras/${redesId}/materias`)
      .set(auth(ccIsiToken))
      .send({ nombre: `No Autorizada F11-${TS}` })
      .expect(403);
  });

  it('un Tutor no puede crear materias (403)', async () => {
    await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(tutor1Token))
      .send({ nombre: `Intento Tutor F11-${TS}` })
      .expect(403);
  });

  it('la misma materia puede existir en dos carreras como registros distintos', async () => {
    const listaIsi = await request(app)
      .get(`/carreras/${isiId}/materias?q=Cálculo I`)
      .set(auth(adminToken))
      .expect(200);
    const listaRedes = await request(app)
      .get(`/carreras/${redesId}/materias?q=Cálculo I`)
      .set(auth(adminToken))
      .expect(200);

    const enIsi = (listaIsi.body as Array<{ id: string }>).some((m) => m.id === materiaCalculoIsi);
    const enRedes = (listaRedes.body as Array<{ id: string }>).some(
      (m) => m.id === materiaCalculoRedes,
    );
    expect(enIsi).toBe(true);
    expect(enRedes).toBe(true);
    expect(materiaCalculoIsi).not.toBe(materiaCalculoRedes);
  });

  it('no permite duplicar una materia en la misma carrera (409)', async () => {
    await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(adminToken))
      .send({ nombre: materiaIsi.nombre })
      .expect(409);
  });

  it('elimina una materia sin calificaciones y rechaza la eliminación si tiene calificaciones (409)', async () => {
    const creada = await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(adminToken))
      .send({ nombre: `Eliminable F11-${TS}` })
      .expect(201);
    await request(app)
      .delete(`/carreras/${isiId}/materias/${creada.body.id}`)
      .set(auth(adminToken))
      .expect(204);

    const conCalificaciones = await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(adminToken))
      .send({ nombre: `Con Calif F11-${TS}` })
      .expect(201);
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');
    await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: conCalificaciones.body.id, periodoAcademicoId: periodoId, valor: 70 })
      .expect(201);
    await request(app)
      .delete(`/carreras/${isiId}/materias/${conCalificaciones.body.id}`)
      .set(auth(adminToken))
      .expect(409);
  });
});

describe('Fase 11 — Calificaciones: escalera de acceso', () => {
  it('un Tutor registra calificación a su tutorado y recibe 403 con un alumno ajeno', async () => {
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');
    const alumno3 = await alumnoIdPorMatricula(adminToken, '2023-011');

    const ok = await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(tutor1Token))
      .send({ materiaId: materiaIsi.id, periodoAcademicoId: periodoId, valor: 80 })
      .expect(201);
    expect(ok.body.valor).toBe(80);
    expect(ok.body.materiaNombre).toBe(materiaIsi.nombre);

    // alumno-3 pertenece a Redes y su tutor es tutor-2: tutor-1 recibe 403.
    await request(app)
      .post(`/alumnos/${alumno3}/calificaciones`)
      .set(auth(tutor1Token))
      .send({ materiaId: materiaRedes.id, periodoAcademicoId: periodoId, valor: 90 })
      .expect(403);
  });

  it('un Tutor no puede operar sobre calificaciones de un alumno de su misma carrera que no es su tutorado', async () => {
    // tutor-1 es de ISI y tiene tutorados a alumno-1 y alumno-2. Se crea un alumno ISI
    // nuevo SIN tutor para comprobar que el tutor no lo ve por ser de "su carrera".
    const email = `sin-tutor-f11-${TS}@test.com`;
    const creado = await request(app)
      .post('/usuarios')
      .set(auth(adminToken))
      .send({
        email,
        nombre: 'Sin',
        apellidos: 'Tutor',
        roles: ['alumno'],
        carreraId: isiId,
        matricula: `ST-F11-${TS}`,
        semestreInicial: 1,
      })
      .expect(201);
    const alumnoId = (creado.body as { usuario: { alumno: { id: string } } }).usuario.alumno.id;

    await request(app)
      .get(`/alumnos/${alumnoId}/calificaciones`)
      .set(auth(tutor1Token))
      .expect(403);
    await request(app)
      .post(`/alumnos/${alumnoId}/calificaciones`)
      .set(auth(tutor1Token))
      .send({ materiaId: materiaIsi.id, periodoAcademicoId: periodoId, valor: 70 })
      .expect(403);
  });

  it('un Coordinador de Carrera edita calificaciones de su carrera y recibe 403 con otra', async () => {
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');
    const alumno3 = await alumnoIdPorMatricula(adminToken, '2023-011');

    // coord-isi puede registrar sobre alumno-1 (ISI) aunque no sea su tutorado directo.
    await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(ccIsiToken))
      .send({ materiaId: materiaIsi2.id, periodoAcademicoId: periodoId, valor: 88 })
      .expect(201);

    // alumno-3 es de Redes: coord-isi recibe 403.
    await request(app)
      .post(`/alumnos/${alumno3}/calificaciones`)
      .set(auth(ccIsiToken))
      .send({ materiaId: materiaRedes.id, periodoAcademicoId: periodoId, valor: 90 })
      .expect(403);
  });

  it('un Coordinador General edita calificaciones de cualquier carrera', async () => {
    const alumno3 = await alumnoIdPorMatricula(adminToken, '2023-011');
    await request(app)
      .post(`/alumnos/${alumno3}/calificaciones`)
      .set(auth(cgToken))
      .send({ materiaId: materiaRedes.id, periodoAcademicoId: periodoId, valor: 75 })
      .expect(201);
  });

  it('un Admin lee calificaciones de cualquier alumno', async () => {
    const alumno3 = await alumnoIdPorMatricula(adminToken, '2023-011');
    const res = await request(app)
      .get(`/alumnos/${alumno3}/calificaciones`)
      .set(auth(adminToken))
      .expect(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it('un Alumno lee sus propias calificaciones pero no las de otro y no puede escribir (403)', async () => {
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');
    const alumno2 = await alumnoIdPorMatricula(adminToken, '2024-002');

    const propias = await request(app)
      .get(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(alumno1Token))
      .expect(200);
    expect(propias.body.items.length).toBeGreaterThanOrEqual(1);

    await request(app)
      .get(`/alumnos/${alumno2}/calificaciones`)
      .set(auth(alumno1Token))
      .expect(403);

    await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(alumno1Token))
      .send({ materiaId: materiaIsi.id, periodoAcademicoId: periodoId, valor: 95 })
      .expect(403);
  });

  it('rechaza registrar una calificación con una materia de otra carrera (400)', async () => {
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');
    const res = await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: materiaRedes.id, periodoAcademicoId: periodoId, valor: 85 })
      .expect(400);
    expect((res.body as { error: string }).error).toContain('no pertenece a la carrera');
  });

  it('el upsert no duplica: al registrar dos veces la misma combinación queda una sola', async () => {
    const alumno1 = await alumnoIdPorMatricula(adminToken, '2024-001');

    await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: materiaIsi.id, periodoAcademicoId: periodoId, valor: 80 })
      .expect(201);
    const reemplazo = await request(app)
      .post(`/alumnos/${alumno1}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: materiaIsi.id, periodoAcademicoId: periodoId, valor: 92 })
      .expect(201);
    expect(reemplazo.body.valor).toBe(92);

    const count = await prisma.calificacion.count({
      where: { alumnoId: alumno1, materiaId: materiaIsi.id, periodoAcademicoId: periodoId },
    });
    expect(count).toBe(1);
  });
});

describe('Fase 11 — Reporte por alumno', () => {
  it('devuelve promedios verificables contra los datos registrados', async () => {
    const email = `reporte-f11-${TS}@test.com`;
    const creado = await request(app)
      .post('/usuarios')
      .set(auth(adminToken))
      .send({
        email,
        nombre: 'Reporte',
        apellidos: 'F11',
        roles: ['alumno'],
        carreraId: isiId,
        matricula: `RP-F11-${TS}`,
        semestreInicial: 1,
      })
      .expect(201);
    const alumnoId = (creado.body as { usuario: { alumno: { id: string } } }).usuario.alumno.id;

    const m1 = await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(adminToken))
      .send({ nombre: `Reporte A F11-${TS}` })
      .expect(201);
    const m2 = await request(app)
      .post(`/carreras/${isiId}/materias`)
      .set(auth(adminToken))
      .send({ nombre: `Reporte B F11-${TS}` })
      .expect(201);

    await request(app)
      .post(`/alumnos/${alumnoId}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: m1.body.id, periodoAcademicoId: periodoId, valor: 80 })
      .expect(201);
    await request(app)
      .post(`/alumnos/${alumnoId}/calificaciones`)
      .set(auth(adminToken))
      .send({ materiaId: m2.body.id, periodoAcademicoId: periodoId, valor: 90 })
      .expect(201);

    const res = await request(app)
      .get(`/alumnos/${alumnoId}/reporte-calificaciones`)
      .set(auth(adminToken))
      .expect(200);

    expect(res.body.promedioGeneral).toBe(85);
    expect(res.body.periodos.length).toBe(1);
    expect(res.body.periodos[0].promedio).toBe(85);
    expect(res.body.periodos[0].materias.length).toBe(2);
    expect(res.body.matricula).toBe(`RP-F11-${TS}`);

    // Verificación independiente contra la base de datos.
    const rows = await prisma.calificacion.findMany({
      where: { alumnoId },
      select: { valor: true },
    });
    const esperado = Math.round((rows.reduce((a, b) => a + b.valor, 0) / rows.length) * 100) / 100;
    expect(res.body.promedioGeneral).toBe(esperado);
  });

  it('un Coordinador de Carrera no puede ver el reporte de un alumno de otra carrera (403)', async () => {
    const alumno3 = await alumnoIdPorMatricula(adminToken, '2023-011');
    await request(app)
      .get(`/alumnos/${alumno3}/reporte-calificaciones`)
      .set(auth(ccIsiToken))
      .expect(403);
  });
});

describe('Fase 11 — Importación masiva de calificaciones', () => {
  it('procesa filas válidas e inválidas sin abortar y reporta motivos por fila', async () => {
    const csv = [
      'matricula,carrera,materia,periodoAcademico,valor',
      `2024-001,Ingeniería en Sistemas,${materiaIsi.nombre},2026-A,70`,
      `2023-011,Redes y Telecomunicaciones,${materiaRedes.nombre},2026-A,77`,
      `999999,Ingeniería en Sistemas,${materiaIsi.nombre},2026-A,60`,
      `2024-001,Ingeniería en Sistemas,${materiaRedes.nombre},2026-A,60`,
      `2024-001,Ingeniería en Sistemas,${materiaIsi.nombre},2026-A,150`,
    ].join('\n');

    const res = await request(app)
      .post('/calificaciones/importar')
      .set(auth(adminToken))
      .attach('archivo', Buffer.from(csv, 'utf8'), {
        filename: 'calif.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    const body = res.body as {
      creadas: number;
      actualizadas: number;
      filas: Array<{ matricula: string }>;
      errores: Array<{ fila: number; matricula: string; motivo: string }>;
    };
    expect(body.creadas + body.actualizadas).toBe(2);
    expect(body.filas.length).toBe(2);
    expect(body.errores.length).toBe(3);

    const motivos = body.errores.map((e) => e.motivo);
    expect(body.errores.some((e) => e.motivo.includes('Matrícula no encontrada'))).toBe(true);
    expect(body.errores.some((e) => e.motivo.includes('no existe en la carrera'))).toBe(true);
    expect(body.errores.some((e) => e.motivo.includes('entre 0 y 100'))).toBe(true);

    const filaMatricula = body.errores.filter((e) => e.matricula === '999999');
    expect(filaMatricula.length).toBe(1);
    void motivos;
  });

  it('un Coordinador de Carrera reporta como error de permiso una fila con matrícula de otra carrera', async () => {
    const csv = [
      'matricula,carrera,materia,periodoAcademico,valor',
      `2024-001,Ingeniería en Sistemas,${materiaIsi.nombre},2026-A,60`,
      `2023-011,Redes y Telecomunicaciones,${materiaRedes.nombre},2026-A,60`,
    ].join('\n');

    const res = await request(app)
      .post('/calificaciones/importar')
      .set(auth(ccIsiToken))
      .attach('archivo', Buffer.from(csv, 'utf8'), {
        filename: 'calif.csv',
        contentType: 'text/csv',
      })
      .expect(201);

    const body = res.body as { filas: unknown[]; errores: Array<{ motivo: string }> };
    expect(body.filas.length).toBe(1); // solo la fila de ISI
    expect(body.errores.length).toBe(1);
    expect(body.errores[0]!.motivo).toContain('Sin permiso');
  });
});

describe('Fase 11 — Plantilla y exportación', () => {
  it('un Coordinador de Carrera descarga la plantilla y puede exportar su carrera (403 con otra)', async () => {
    const plantilla = await request(app)
      .get('/alumnos/plantilla-importacion-calificaciones')
      .responseType('arraybuffer')
      .set(auth(ccIsiToken))
      .expect(200);
    expect(plantilla.headers['content-type']).toContain('spreadsheetml');
    expect((plantilla.body as Buffer)[0]).toBe(0x50);

    const ok = await request(app)
      .get('/calificaciones/exportar')
      .responseType('arraybuffer')
      .set(auth(ccIsiToken))
      .expect(200);
    expect((ok.body as Buffer)[0]).toBe(0x50);

    await request(app)
      .get(`/calificaciones/exportar?carrera=${redesId}`)
      .set(auth(ccIsiToken))
      .expect(403);
  });

  it('exporta un .xlsx válido con filtros y contiene la matrícula como columna', async () => {
    const res = await request(app)
      .get(`/calificaciones/exportar?materia=${materiaIsi.id}&periodoAcademico=${periodoId}`)
      .responseType('arraybuffer')
      .set(auth(adminToken))
      .expect(200);

    const buf = res.body as Buffer;
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
    expect(buf.length).toBeGreaterThan(100);

    // Se lee el .xlsx de vuelta para verificar que las columnas usan la matrícula
    // como identificador visible (nunca un id interno).
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buf as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    const sheet = workbook.worksheets[0]!;
    expect(sheet.getCell(1, 1).value).toBe('matricula');

    let hayMatricula = false;
    sheet.eachRow((row) => {
      if (row.getCell(1).value === '2024-001') {
        hayMatricula = true;
      }
    });
    expect(hayMatricula).toBe(true);

    // No debe exponerse ningún id interno (cuid/gui) como columna.
    const cabecera = sheet.getRow(1).values as Array<unknown>;
    expect(JSON.stringify(cabecera)).not.toContain('alumnoId');
  });
});
