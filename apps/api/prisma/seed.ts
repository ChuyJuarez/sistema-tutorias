import 'dotenv/config';

import crypto from 'node:crypto';

import { PrismaClient } from '@prisma/client';

import { ROLES } from '@sistema-tutorias/shared';

import { hashPassword } from '../src/lib/passwords';
import { ensureRolesAndPermissions } from './seed-base';

const prisma = new PrismaClient();

const PASSWORD = 'Test1234!';

interface UsuarioSeed {
  email: string;
  nombre: string;
  apellidos: string;
  roles: string[];
  carreraCoordinador?: string;
  tutorCarrera?: string;
  alumno?: { carrera: string; matricula: string; semestre: number; tutorEmail: string };
}

const CARRERAS = [
  { nombre: 'Ingeniería en Sistemas', facultad: 'Facultad de Ingeniería' },
  { nombre: 'Redes y Telecomunicaciones', facultad: 'Facultad de Ingeniería' },
];

const USUARIOS: UsuarioSeed[] = [
  { email: 'admin@test.com', nombre: 'Admin', apellidos: 'Principal', roles: [ROLES.ADMIN] },
  {
    email: 'coord-general@test.com',
    nombre: 'Coordinadora',
    apellidos: 'General',
    roles: [ROLES.COORDINADOR_GENERAL],
  },
  {
    email: 'coord-isi@test.com',
    nombre: 'Coordinador',
    apellidos: 'ISI',
    roles: [ROLES.COORDINADOR_CARRERA],
    carreraCoordinador: 'Ingeniería en Sistemas',
  },
  {
    email: 'coord-redes@test.com',
    nombre: 'Coordinador',
    apellidos: 'Redes',
    roles: [ROLES.COORDINADOR_CARRERA],
    carreraCoordinador: 'Redes y Telecomunicaciones',
  },
  {
    email: 'tutor-1@test.com',
    nombre: 'Tutor',
    apellidos: 'Uno',
    roles: [ROLES.TUTOR],
    tutorCarrera: 'Ingeniería en Sistemas',
  },
  {
    email: 'tutor-2@test.com',
    nombre: 'Tutor',
    apellidos: 'Dos',
    roles: [ROLES.TUTOR, ROLES.TOMADOR_ASISTENCIA],
    tutorCarrera: 'Redes y Telecomunicaciones',
  },
  {
    email: 'alumno-1@test.com',
    nombre: 'Alumno',
    apellidos: 'Uno',
    roles: [ROLES.ALUMNO],
    alumno: {
      carrera: 'Ingeniería en Sistemas',
      matricula: '2024-001',
      semestre: 3,
      tutorEmail: 'tutor-1@test.com',
    },
  },
  {
    email: 'alumno-2@test.com',
    nombre: 'Alumno',
    apellidos: 'Dos',
    roles: [ROLES.ALUMNO],
    alumno: {
      carrera: 'Ingeniería en Sistemas',
      matricula: '2024-002',
      semestre: 5,
      tutorEmail: 'tutor-1@test.com',
    },
  },
  {
    email: 'alumno-3@test.com',
    nombre: 'Alumno',
    apellidos: 'Tres',
    roles: [ROLES.ALUMNO],
    alumno: {
      carrera: 'Redes y Telecomunicaciones',
      matricula: '2023-011',
      semestre: 7,
      tutorEmail: 'tutor-2@test.com',
    },
  },
  {
    email: 'tomador@test.com',
    nombre: 'Tomador',
    apellidos: 'Asistencia',
    roles: [ROLES.TOMADOR_ASISTENCIA],
  },
];

async function main(): Promise<void> {
  await ensureRolesAndPermissions(prisma);

  const carreraIds = new Map<string, string>();
  for (const c of CARRERAS) {
    const row = await prisma.carrera.upsert({
      where: { nombre: c.nombre },
      update: { facultad: c.facultad },
      create: { nombre: c.nombre, facultad: c.facultad },
    });
    carreraIds.set(c.nombre, row.id);
  }

  const userIds = new Map<string, string>();
  for (const u of USUARIOS) {
    const passwordHash = await hashPassword(PASSWORD);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { nombre: u.nombre, apellidos: u.apellidos, activo: true, passwordHash },
      create: {
        email: u.email,
        nombre: u.nombre,
        apellidos: u.apellidos,
        passwordHash,
      },
    });
    userIds.set(u.email, user.id);

    for (const rol of u.roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { nombre: rol } });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        update: {},
        create: { userId: user.id, roleId: role.id },
      });
    }
  }

  for (const u of USUARIOS) {
    if (u.carreraCoordinador) {
      const userId = userIds.get(u.email);
      if (userId) {
        await prisma.carrera.update({
          where: { nombre: u.carreraCoordinador },
          data: { coordinadorUserId: userId },
        });
      }
    }
  }

  for (const u of USUARIOS) {
    if (u.tutorCarrera) {
      const userId = userIds.get(u.email);
      const carreraId = carreraIds.get(u.tutorCarrera);
      if (userId && carreraId) {
        await prisma.tutor.upsert({
          where: { userId },
          update: { carreraId },
          create: { userId, carreraId },
        });
      }
    }
  }

  for (const u of USUARIOS) {
    if (u.alumno) {
      const userId = userIds.get(u.email);
      const carreraId = carreraIds.get(u.alumno.carrera);
      const tutorUserId = userIds.get(u.alumno.tutorEmail);
      if (userId && carreraId && tutorUserId) {
        await prisma.alumno.upsert({
          where: { matricula: u.alumno.matricula },
          update: { userId, carreraId, semestre: u.alumno.semestre, tutorUserId },
          create: {
            userId,
            carreraId,
            matricula: u.alumno.matricula,
            semestre: u.alumno.semestre,
            tutorUserId,
            qrUuid: crypto.randomUUID(),
          },
        });
      }
    }
  }

  await prisma.periodoAcademico.upsert({
    where: { nombre: '2026-A' },
    update: {},
    create: {
      nombre: '2026-A',
      fechaInicio: new Date('2026-01-12T00:00:00.000Z'),
      fechaFin: new Date('2026-06-30T00:00:00.000Z'),
    },
  });

  // Sesiones de ejemplo (idempotente: se reemplazan en cada seed).
  await prisma.sesionTutoria.deleteMany({});
  const hace = (dias: number) => new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const a1 = await prisma.alumno.findUniqueOrThrow({ where: { matricula: '2024-001' } });
  const a3 = await prisma.alumno.findUniqueOrThrow({ where: { matricula: '2023-011' } });
  const tutor1Id = userIds.get('tutor-1@test.com')!;
  const tutor2Id = userIds.get('tutor-2@test.com')!;
  await prisma.sesionTutoria.createMany({
    data: [
      {
        alumnoId: a1.id,
        tutorId: tutor1Id,
        fecha: hace(7),
        modalidad: 'presencial',
        motivo: 'Seguimiento académico',
        notas: 'Avance favorable en cálculo.',
        planSeguimiento: 'Repasar derivadas.',
        proximaCitaFecha: hace(-7),
      },
      {
        alumnoId: a1.id,
        tutorId: tutor1Id,
        fecha: hace(90),
        modalidad: 'virtual',
        motivo: 'Adaptación al semestre',
        notas: 'Dudas generales.',
        planSeguimiento: 'Reunión de repaso.',
        proximaCitaFecha: null,
      },
      {
        alumnoId: a3.id,
        tutorId: tutor2Id,
        fecha: hace(120),
        modalidad: 'presencial',
        motivo: 'Orientación',
        notas: 'Sin mayor novedad.',
        planSeguimiento: 'Continuar con el plan.',
        proximaCitaFecha: null,
      },
    ],
  });

  // Eventos de ejemplo (idempotente: se reemplazan en cada seed).
  await prisma.asistenciaEvento.deleteMany({});
  await prisma.evento.deleteMany({});
  const adminId = userIds.get('admin@test.com')!;
  const rel = (dias: number) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  const eDeportivo = await prisma.evento.create({
    data: {
      nombre: 'Jornada deportiva 2026',
      tipo: 'deportivo',
      carreraId: null,
      fechaInicio: rel(-3),
      fechaFin: rel(3),
      horasOtorgadas: 4,
      creadoPorUserId: adminId,
    },
  });
  await prisma.evento.create({
    data: {
      nombre: 'Feria académica de ingeniería',
      tipo: 'academico',
      carreraId: carreraIds.get('Ingeniería en Sistemas'),
      fechaInicio: rel(-1),
      fechaFin: rel(1),
      horasOtorgadas: 2.5,
      creadoPorUserId: adminId,
    },
  });
  await prisma.evento.create({
    data: {
      nombre: 'Festival cultural universitario',
      tipo: 'cultural',
      carreraId: null,
      fechaInicio: rel(-10),
      fechaFin: rel(10),
      horasOtorgadas: 1.5,
      creadoPorUserId: adminId,
    },
  });
  await prisma.asistenciaEvento.create({
    data: {
      eventoId: eDeportivo.id,
      alumnoId: a1.id,
      fechaHoraLocal: rel(-2),
      fecha: (() => {
        const d = rel(-2);
        d.setUTCHours(0, 0, 0, 0);
        return d;
      })(),
      registradoPorUserId: adminId,
      origen: 'online',
      syncUuid: crypto.randomUUID(),
    },
  });
  // Topes de horas por tipo (null = sin tope).
  await prisma.configuracion.upsert({
    where: { clave: 'topeHorasPorTipo' },
    update: {},
    create: {
      clave: 'topeHorasPorTipo',
      valorJson: JSON.stringify({ deportivo: null, academico: null, cultural: null }),
    },
  });

  // Encuesta socioeconómica de ejemplo (idempotente: se reemplaza en cada seed).
  await prisma.respuestaEncuesta.deleteMany({});
  await prisma.encuesta.deleteMany({});
  const schemaSocio = [
    {
      id: 'ingreso',
      tipo: 'opcion_multiple',
      titulo: 'Rango de ingreso familiar mensual',
      opciones: ['Menos de $5,000', '$5,000 - $10,000', 'Más de $10,000'],
      requerida: true,
    },
    {
      id: 'satisfaccion',
      tipo: 'escala',
      titulo: 'Nivel de satisfacción con la tutoría',
      min: 1,
      max: 5,
      requerida: true,
    },
    {
      id: 'integrantes',
      tipo: 'numerico',
      titulo: '¿Cuántas personas viven en tu hogar?',
      min: 1,
      max: 12,
      requerida: true,
    },
    { id: 'comentarios', tipo: 'texto', titulo: 'Comentarios adicionales', requerida: false },
  ];
  const eSocio = await prisma.encuesta.create({
    data: {
      titulo: 'Encuesta socioeconómica 2026',
      descripcion: 'Encuesta anual para conocer el contexto socioeconómico de los alumnos.',
      schemaJson: JSON.stringify(schemaSocio),
      alcance: 'facultad',
      fechaInicio: rel(-30),
      fechaFin: rel(30),
      creadaPorUserId: adminId,
    },
  });
  const a2 = await prisma.alumno.findUniqueOrThrow({ where: { matricula: '2024-002' } });
  await prisma.respuestaEncuesta.createMany({
    data: [
      {
        encuestaId: eSocio.id,
        alumnoId: a1.id,
        respuestasJson: JSON.stringify({
          ingreso: '$5,000 - $10,000',
          satisfaccion: 4,
          integrantes: 4,
          comentarios: 'Todo bien.',
        }),
      },
      {
        encuestaId: eSocio.id,
        alumnoId: a2.id,
        respuestasJson: JSON.stringify({
          ingreso: 'Menos de $5,000',
          satisfaccion: 3,
          integrantes: 5,
          comentarios: '',
        }),
      },
    ],
  });

  console.log('Seed completado. Usuarios de prueba con contraseña "Test1234!"');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
