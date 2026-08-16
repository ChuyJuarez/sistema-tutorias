import crypto from 'node:crypto';

import { Prisma } from '@prisma/client';
import {
  ROLES,
  type AlumnoDetail,
  type AlumnoUpdateInput,
  type ListaAlumnosQuery,
} from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { generarPasswordAleatoria, hashPassword } from '../../lib/passwords';
import { prisma } from '../../lib/prisma';
import { redis } from '../../lib/redis';
import { getAlcanceCarrera } from '../../lib/scoping';
import {
  crearLibroExportacionAlumnos,
  crearLibroPlantilla,
  crearLibroResultadoImportacion,
  parsearArchivoAlumnos,
} from '../../lib/xlsx';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

function importResultKey(resultadoId: string): string {
  return `importacion_resultado:${resultadoId}`;
}

const selectAlumnoDetalle = {
  id: true,
  userId: true,
  carreraId: true,
  matricula: true,
  semestre: true,
  estado: true,
  tutorUserId: true,
  qrUuid: true,
  user: {
    select: {
      id: true,
      email: true,
      nombre: true,
      apellidos: true,
      activo: true,
    },
  },
  carrera: { select: { id: true, nombre: true, facultad: true } },
  tutor: { select: { id: true, email: true, nombre: true, apellidos: true } },
} satisfies Prisma.AlumnoSelect;

function mapearDetalle(
  row: Prisma.AlumnoGetPayload<{ select: typeof selectAlumnoDetalle }>,
): AlumnoDetail {
  return {
    id: row.id,
    userId: row.userId,
    carreraId: row.carreraId,
    matricula: row.matricula,
    semestre: row.semestre,
    estado: row.estado,
    tutorUserId: row.tutorUserId,
    qrUuid: row.qrUuid,
    user: row.user,
    carrera: row.carrera,
    tutor: row.tutor,
  };
}

async function buscarAlumnoPorId(param: string) {
  return prisma.alumno.findFirst({
    where: { OR: [{ id: param }, { userId: param }] },
    include: { user: true },
  });
}

export async function listarAlumnos(params: ListaAlumnosQuery, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);

  let carreraFilter = params.carrera;
  if (alcance) {
    if (params.carrera && params.carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const ands: Prisma.AlumnoWhereInput[] = [];
  if (carreraFilter) {
    ands.push({ carreraId: carreraFilter });
  }
  const esTutor = ejecutor.roles.includes(ROLES.TUTOR);
  const esAdminGlobal =
    ejecutor.roles.includes(ROLES.ADMIN) || ejecutor.roles.includes(ROLES.COORDINADOR_GENERAL);
  if (!alcance && !esAdminGlobal && esTutor) {
    ands.push({ tutorUserId: ejecutor.id });
  }
  if (params.semestre) {
    ands.push({ semestre: params.semestre });
  }
  if (params.estado) {
    ands.push({ estado: params.estado });
  }
  if (params.q) {
    ands.push({
      OR: [
        { matricula: { contains: params.q, mode: 'insensitive' } },
        { user: { nombre: { contains: params.q, mode: 'insensitive' } } },
        { user: { apellidos: { contains: params.q, mode: 'insensitive' } } },
        { user: { email: { contains: params.q, mode: 'insensitive' } } },
      ],
    });
  }
  const where: Prisma.AlumnoWhereInput = ands.length > 0 ? { AND: ands } : {};

  const [items, total] = await Promise.all([
    prisma.alumno.findMany({
      where,
      include: {
        user: { select: { id: true, email: true, nombre: true, apellidos: true, activo: true } },
        carrera: { select: { id: true, nombre: true } },
        tutor: { select: { id: true, email: true, nombre: true, apellidos: true } },
      },
      orderBy: { matricula: 'asc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
    prisma.alumno.count({ where }),
  ]);

  return {
    items: items.map((a) => ({
      id: a.id,
      userId: a.userId,
      matricula: a.matricula,
      semestre: a.semestre,
      estado: a.estado,
      qrUuid: a.qrUuid,
      user: a.user,
      carrera: a.carrera,
      tutor: a.tutor,
    })),
    total,
    page: params.page,
    pageSize: params.pageSize,
  };
}

export async function detalleAlumno(param: string, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: param }, { userId: param }] },
    select: selectAlumnoDetalle,
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }
  if (alcance && alumno.carreraId !== alcance) {
    throw new HttpError(403, 'El alumno no pertenece a tu carrera');
  }
  const esTutor = ejecutor.roles.includes(ROLES.TUTOR);
  const esAdminGlobal =
    ejecutor.roles.includes(ROLES.ADMIN) || ejecutor.roles.includes(ROLES.COORDINADOR_GENERAL);
  if (!alcance && !esAdminGlobal && esTutor && alumno.tutorUserId !== ejecutor.id) {
    throw new HttpError(403, 'El alumno no está asignado a tu tutoría');
  }
  return mapearDetalle(alumno);
}

export async function editarAlumno(
  param: string,
  input: AlumnoUpdateInput,
  ejecutor: EjecutorContext,
) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const alumno = await buscarAlumnoPorId(param);
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }

  if (alcance && alumno.carreraId !== alcance) {
    throw new HttpError(403, 'El alumno no pertenece a tu carrera');
  }
  if (alcance && input.carreraId && input.carreraId !== alcance) {
    throw new HttpError(403, 'No puedes mover el alumno a otra carrera');
  }

  if (input.semestre !== undefined) {
    const esAdmin = ejecutor.roles.includes(ROLES.ADMIN);
    if (!esAdmin || !input.permitirEdicionManualSemestre) {
      throw new HttpError(
        403,
        'El semestre solo puede editarse manualmente por un Administrador con la opción explícita',
      );
    }
  }

  if (input.tutorUserId) {
    const tutor = await prisma.tutor.findUnique({ where: { userId: input.tutorUserId } });
    if (!tutor) {
      throw new HttpError(400, 'El tutor no existe');
    }
    if (tutor.carreraId !== (input.carreraId ?? alumno.carreraId)) {
      throw new HttpError(400, 'El tutor debe pertenecer a la misma carrera del alumno');
    }
  }

  if (input.matricula && input.matricula !== alumno.matricula) {
    const existe = await prisma.alumno.findUnique({ where: { matricula: input.matricula } });
    if (existe) {
      throw new HttpError(409, 'Ya existe un alumno con esa matrícula');
    }
  }

  if (input.email && input.email !== alumno.user.email) {
    const existe = await prisma.user.findUnique({ where: { email: input.email } });
    if (existe) {
      throw new HttpError(409, 'Ya existe un usuario con ese correo');
    }
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: alumno.userId },
      data: {
        nombre: input.nombre,
        apellidos: input.apellidos,
        email: input.email,
      },
    }),
    prisma.alumno.update({
      where: { id: alumno.id },
      data: {
        matricula: input.matricula,
        carreraId: input.carreraId,
        estado: input.estado,
        semestre: input.semestre,
        ...(input.tutorUserId !== undefined ? { tutorUserId: input.tutorUserId } : {}),
      },
    }),
  ]);

  return detalleAlumno(alumno.id, ejecutor);
}

export async function asignarTutor(
  alumnoParam: string,
  tutorUserId: string,
  ejecutor: EjecutorContext,
) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const alumno = await buscarAlumnoPorId(alumnoParam);
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }
  if (alcance && alumno.carreraId !== alcance) {
    throw new HttpError(403, 'El alumno no pertenece a tu carrera');
  }

  const tutor = await prisma.tutor.findUnique({ where: { userId: tutorUserId } });
  if (!tutor) {
    throw new HttpError(400, 'El tutor no existe');
  }
  if (tutor.carreraId !== alumno.carreraId) {
    throw new HttpError(400, 'El tutor debe pertenecer a la misma carrera del alumno');
  }

  await prisma.alumno.update({ where: { id: alumno.id }, data: { tutorUserId } });
  return detalleAlumno(alumno.id, ejecutor);
}

export async function plantillaImportacion(): Promise<Buffer> {
  return crearLibroPlantilla();
}

async function crearAlumnoDesdeFila(
  fila: Record<string, string>,
  alcance: string | null,
): Promise<{ matricula: string; correo: string; contrasenaTemporal: string }> {
  const nombre = fila.nombre?.trim();
  const apellidos = fila.apellidos?.trim();
  const correo = fila.correo?.trim().toLowerCase();
  const matricula = fila.matricula?.trim();

  if (!nombre || !apellidos || !correo || !matricula) {
    throw new Error('Faltan columnas obligatorias: nombre, apellidos, correo, matricula');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw new Error(`Correo inválido: ${correo}`);
  }

  const semestreInicial = fila.semestreInicial ? Number(fila.semestreInicial) : 1;
  if (!Number.isInteger(semestreInicial) || semestreInicial < 1 || semestreInicial > 12) {
    throw new Error('semestreInicial debe ser un número entre 1 y 12');
  }

  let carreraId: string;
  if (alcance) {
    carreraId = alcance;
  } else {
    const nombreCarrera = fila.carrera?.trim();
    if (!nombreCarrera) {
      throw new Error('Falta la columna carrera');
    }
    const carrera = await prisma.carrera.findFirst({
      where: { nombre: nombreCarrera },
      select: { id: true },
    });
    if (!carrera) {
      throw new Error(`Carrera no encontrada: ${nombreCarrera}`);
    }
    carreraId = carrera.id;
  }

  const existeCorreo = await prisma.user.findUnique({ where: { email: correo } });
  if (existeCorreo) {
    throw new Error(`Ya existe un usuario con el correo ${correo}`);
  }
  const existeMatricula = await prisma.alumno.findUnique({ where: { matricula } });
  if (existeMatricula) {
    throw new Error(`Ya existe un alumno con la matrícula ${matricula}`);
  }

  const contrasenaTemporal = generarPasswordAleatoria(12);
  const passwordHash = await hashPassword(contrasenaTemporal);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: correo,
        nombre,
        apellidos,
        passwordHash,
        debeCambiarPassword: true,
        roles: { create: { role: { connect: { nombre: 'alumno' } } } },
      },
    });
    await tx.alumno.create({
      data: {
        userId: user.id,
        carreraId,
        matricula,
        semestre: semestreInicial,
        qrUuid: crypto.randomUUID(),
      },
    });
  });

  return { matricula, correo, contrasenaTemporal };
}

export async function importarAlumnos(buffer: Buffer, filename: string, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const filas = await parsearArchivoAlumnos(buffer, filename);

  const creados: Array<{
    fila: number;
    matricula: string;
    correo: string;
    contrasenaTemporal: string;
  }> = [];
  const errores: Array<{ fila: number; motivo: string }> = [];

  for (let i = 0; i < filas.length; i++) {
    const numeroFila = i + 2; // fila 1 = encabezado
    try {
      const resultado = await crearAlumnoDesdeFila(filas[i]!, alcance);
      creados.push({ fila: numeroFila, ...resultado });
    } catch (err) {
      const motivo =
        err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
          ? 'Registro duplicado (correo o matrícula)'
          : err instanceof Error
            ? err.message
            : 'Error desconocido';
      errores.push({ fila: numeroFila, motivo });
    }
  }

  const resultadoId = crypto.randomUUID();
  await redis.set(importResultKey(resultadoId), JSON.stringify(creados), 'EX', 60 * 30);

  return { resumen: { creados, errores }, resultadoId };
}

export async function obtenerResultadoImportacion(resultadoId: string): Promise<Buffer> {
  const raw = await redis.get(importResultKey(resultadoId));
  if (!raw) {
    throw new HttpError(404, 'Resultado de importación no encontrado o expirado');
  }
  const creados = JSON.parse(raw) as Array<{
    fila: number;
    matricula: string;
    correo: string;
    contrasenaTemporal: string;
  }>;
  return crearLibroResultadoImportacion(
    creados.map((c) => ({
      matricula: c.matricula,
      correo: c.correo,
      contrasenaTemporal: c.contrasenaTemporal,
    })),
  );
}

export interface FiltrosExportacion {
  carrera?: string;
  semestre?: number;
  estado?: string;
}

export async function exportarAlumnos(filtros: FiltrosExportacion, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);

  let carreraFilter = filtros.carrera;
  if (alcance) {
    if (filtros.carrera && filtros.carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const ands: Prisma.AlumnoWhereInput[] = [];
  if (carreraFilter) {
    ands.push({ carreraId: carreraFilter });
  }
  if (filtros.semestre) {
    ands.push({ semestre: filtros.semestre });
  }
  if (filtros.estado) {
    ands.push({ estado: filtros.estado });
  }
  const where: Prisma.AlumnoWhereInput = ands.length > 0 ? { AND: ands } : {};

  const alumnos = await prisma.alumno.findMany({
    where,
    include: {
      user: { select: { email: true, nombre: true, apellidos: true } },
      carrera: { select: { nombre: true } },
      tutor: { select: { nombre: true, apellidos: true } },
    },
    orderBy: { matricula: 'asc' },
  });

  const filas = alumnos.map((a) => ({
    matricula: a.matricula,
    nombre: a.user.nombre,
    apellidos: a.user.apellidos,
    correo: a.user.email,
    carrera: a.carrera.nombre,
    semestre: a.semestre,
    estado: a.estado,
    tutor: a.tutor ? `${a.tutor.nombre} ${a.tutor.apellidos}` : '',
    qrUuid: a.qrUuid,
  }));

  return crearLibroExportacionAlumnos(filas);
}
