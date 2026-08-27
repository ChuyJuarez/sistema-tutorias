import {
  RANGO_CALIFICACION_MAX,
  RANGO_CALIFICACION_MIN,
  ROLES,
  type CalificacionInfo,
  type CalificacionUpsertInput,
  type CalificacionUpdateInput,
  type FiltrosExportacionCalificaciones,
  type ListaCalificacionesQuery,
  type ReporteCalificaciones,
  type ResultadoImportacionCalificaciones,
} from '@sistema-tutorias/shared';

import type { Prisma } from '@prisma/client';

import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';
import {
  crearLibroExportacionCalificaciones,
  crearLibroPlantillaCalificaciones,
  parsearArchivoCalificaciones,
} from '../../lib/xlsx';
import {
  buscarAlumnoBase,
  resolverAccesoCalificaciones,
  type EjecutorContext,
} from './calificaciones.acceso';

const selectCalificacion = {
  id: true,
  alumnoId: true,
  materiaId: true,
  periodoAcademicoId: true,
  valor: true,
  fecha: true,
  registradoPorUserId: true,
  createdAt: true,
  updatedAt: true,
  materia: { select: { id: true, nombre: true, nombreMaestroEncargado: true } },
  periodoAcademico: { select: { id: true, nombre: true } },
  registradoPor: { select: { id: true, email: true, nombre: true, apellidos: true } },
} satisfies Prisma.CalificacionSelect;

type CalificacionRow = Prisma.CalificacionGetPayload<{ select: typeof selectCalificacion }>;

function redondear(v: number): number {
  return Math.round(v * 100) / 100;
}

function mapear(c: CalificacionRow): CalificacionInfo {
  return {
    id: c.id,
    alumnoId: c.alumnoId,
    materiaId: c.materiaId,
    materiaNombre: c.materia.nombre,
    materiaMaestroEncargado: c.materia.nombreMaestroEncargado,
    periodoAcademicoId: c.periodoAcademicoId,
    periodoAcademicoNombre: c.periodoAcademico.nombre,
    valor: c.valor,
    fecha: c.fecha.toISOString(),
    registradoPorUserId: c.registradoPorUserId,
    registradoPor: c.registradoPor,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

/** Valida que la materia exista, esté activa y pertenezca a la carrera del alumno. */
async function validarMateriaDeCarrera(materiaId: string, carreraId: string) {
  const materia = await prisma.materia.findUnique({
    where: { id: materiaId },
    select: { id: true, carreraId: true, activa: true },
  });
  if (!materia) {
    throw new HttpError(400, 'La materia seleccionada no existe');
  }
  if (!materia.activa) {
    throw new HttpError(400, 'La materia está desactivada');
  }
  if (materia.carreraId !== carreraId) {
    throw new HttpError(
      400,
      'La materia no pertenece a la carrera del alumno. Verifica que el alumno y la materia compartan carrera.',
    );
  }
  return materia;
}

async function validarPeriodo(periodoAcademicoId: string) {
  const periodo = await prisma.periodoAcademico.findUnique({ where: { id: periodoAcademicoId } });
  if (!periodo) {
    throw new HttpError(400, 'El periodo académico seleccionado no existe');
  }
  return periodo;
}

export async function historialCalificaciones(
  alumnoParam: string,
  query: ListaCalificacionesQuery,
  ejecutor: EjecutorContext,
) {
  const alumno = await buscarAlumnoBase(alumnoParam);
  const acceso = await resolverAccesoCalificaciones(alumno, ejecutor);
  if (!acceso.puedeLeer) {
    throw new HttpError(403, 'No tienes acceso a las calificaciones de este alumno');
  }

  const where: Prisma.CalificacionWhereInput = { alumnoId: alumno.id };
  if (query.periodoAcademicoId) {
    where.periodoAcademicoId = query.periodoAcademicoId;
  }
  if (query.materiaId) {
    where.materiaId = query.materiaId;
  }

  const [items, total] = await Promise.all([
    prisma.calificacion.findMany({
      where,
      select: selectCalificacion,
      orderBy: [{ periodoAcademico: { fechaInicio: 'desc' } }, { materia: { nombre: 'asc' } }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.calificacion.count({ where }),
  ]);

  return { items: items.map(mapear), total, page: query.page, pageSize: query.pageSize };
}

/** Crea o reemplaza la calificación vigente de la combinación alumno/materia/periodo. */
export async function upsertCalificacion(
  alumnoParam: string,
  input: CalificacionUpsertInput,
  ejecutor: EjecutorContext,
) {
  const alumno = await buscarAlumnoBase(alumnoParam);
  const acceso = await resolverAccesoCalificaciones(alumno, ejecutor);
  if (!acceso.puedeEditar) {
    throw new HttpError(403, 'No tienes permiso para editar calificaciones de este alumno');
  }
  await validarMateriaDeCarrera(input.materiaId, alumno.carreraId);
  await validarPeriodo(input.periodoAcademicoId);

  const valor = redondear(input.valor);
  const fecha = input.fecha ?? new Date();

  const existente = await prisma.calificacion.findUnique({
    where: {
      alumnoId_materiaId_periodoAcademicoId: {
        alumnoId: alumno.id,
        materiaId: input.materiaId,
        periodoAcademicoId: input.periodoAcademicoId,
      },
    },
  });

  if (existente) {
    const actualizada = await prisma.calificacion.update({
      where: { id: existente.id },
      data: { valor, fecha, registradoPorUserId: ejecutor.id },
      select: selectCalificacion,
    });
    return mapear(actualizada);
  }

  const creada = await prisma.calificacion.create({
    data: {
      alumnoId: alumno.id,
      materiaId: input.materiaId,
      periodoAcademicoId: input.periodoAcademicoId,
      valor,
      fecha,
      registradoPorUserId: ejecutor.id,
    },
    select: selectCalificacion,
  });
  return mapear(creada);
}

export async function editarCalificacion(
  alumnoParam: string,
  calificacionId: string,
  input: CalificacionUpdateInput,
  ejecutor: EjecutorContext,
) {
  const alumno = await buscarAlumnoBase(alumnoParam);
  const acceso = await resolverAccesoCalificaciones(alumno, ejecutor);
  if (!acceso.puedeEditar) {
    throw new HttpError(403, 'No tienes permiso para editar calificaciones de este alumno');
  }

  const calificacion = await prisma.calificacion.findUnique({ where: { id: calificacionId } });
  if (!calificacion || calificacion.alumnoId !== alumno.id) {
    throw new HttpError(404, 'Calificación no encontrada');
  }

  const nuevaMateriaId = input.materiaId ?? calificacion.materiaId;
  const nuevoPeriodoId = input.periodoAcademicoId ?? calificacion.periodoAcademicoId;
  await validarMateriaDeCarrera(nuevaMateriaId, alumno.carreraId);
  if (input.periodoAcademicoId) {
    await validarPeriodo(input.periodoAcademicoId);
  }

  if (
    nuevaMateriaId !== calificacion.materiaId ||
    nuevoPeriodoId !== calificacion.periodoAcademicoId
  ) {
    const colision = await prisma.calificacion.findUnique({
      where: {
        alumnoId_materiaId_periodoAcademicoId: {
          alumnoId: alumno.id,
          materiaId: nuevaMateriaId,
          periodoAcademicoId: nuevoPeriodoId,
        },
      },
    });
    if (colision && colision.id !== calificacionId) {
      throw new HttpError(
        409,
        'Ya existe una calificación para esa materia y periodo. Edita ese registro directamente.',
      );
    }
  }

  const actualizada = await prisma.calificacion.update({
    where: { id: calificacionId },
    data: {
      materiaId: input.materiaId,
      periodoAcademicoId: input.periodoAcademicoId,
      valor: input.valor !== undefined ? redondear(input.valor) : undefined,
      fecha: input.fecha,
      registradoPorUserId: ejecutor.id,
    },
    select: selectCalificacion,
  });
  return mapear(actualizada);
}

export async function reporteCalificaciones(
  alumnoParam: string,
  ejecutor: EjecutorContext,
): Promise<ReporteCalificaciones> {
  const alumno = await prisma.alumno.findFirst({
    where: { OR: [{ id: alumnoParam }, { userId: alumnoParam }] },
    include: {
      user: { select: { nombre: true, apellidos: true } },
      carrera: { select: { id: true, nombre: true } },
    },
  });
  if (!alumno) {
    throw new HttpError(404, 'Alumno no encontrado');
  }
  const acceso = await resolverAccesoCalificaciones(alumno, ejecutor);
  if (!acceso.puedeLeer) {
    throw new HttpError(403, 'No tienes acceso a las calificaciones de este alumno');
  }

  const calificaciones = await prisma.calificacion.findMany({
    where: { alumnoId: alumno.id },
    include: {
      materia: { select: { id: true, nombre: true, nombreMaestroEncargado: true } },
      periodoAcademico: { select: { id: true, nombre: true } },
    },
    orderBy: [{ periodoAcademico: { fechaInicio: 'asc' } }, { materia: { nombre: 'asc' } }],
  });

  const promedioDe = (valores: number[]): number | null =>
    valores.length > 0 ? redondear(valores.reduce((a, b) => a + b, 0) / valores.length) : null;

  const porPeriodo = new Map<
    string,
    {
      id: string;
      nombre: string;
      valores: number[];
      materias: Map<string, { valor: number; fecha: Date }>;
    }
  >();
  for (const c of calificaciones) {
    let p = porPeriodo.get(c.periodoAcademicoId);
    if (!p) {
      p = {
        id: c.periodoAcademicoId,
        nombre: c.periodoAcademico.nombre,
        valores: [],
        materias: new Map(),
      };
      porPeriodo.set(c.periodoAcademicoId, p);
    }
    p.valores.push(c.valor);
    p.materias.set(c.materiaId, { valor: c.valor, fecha: c.fecha });
  }

  const periodos = [...porPeriodo.values()].map((p) => ({
    periodoAcademicoId: p.id,
    periodoAcademicoNombre: p.nombre,
    promedio: promedioDe(p.valores),
    materias: [...p.materias.entries()].map(([materiaId, m]) => {
      const materia = calificaciones.find((c) => c.materiaId === materiaId)!.materia;
      return {
        materiaId,
        materiaNombre: materia.nombre,
        maestroEncargado: materia.nombreMaestroEncargado,
        valor: m.valor,
        fecha: m.fecha.toISOString(),
      };
    }),
  }));

  return {
    alumnoId: alumno.id,
    matricula: alumno.matricula,
    nombre: alumno.user.nombre,
    apellidos: alumno.user.apellidos,
    carrera: alumno.carrera,
    promedioGeneral: promedioDe(calificaciones.map((c) => c.valor)),
    periodos,
  };
}

// ---------- Plantilla / importación / exportación ----------

export async function plantillaImportacionCalificaciones(
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const where: Prisma.MateriaWhereInput =
    alcance && !esAdminGlobal(ejecutor.roles) ? { carreraId: alcance } : {};
  const materias = await prisma.materia.findMany({
    where,
    include: { carrera: { select: { nombre: true } } },
    orderBy: [{ carrera: { nombre: 'asc' } }, { nombre: 'asc' }],
  });
  const periodos = await prisma.periodoAcademico.findMany({ orderBy: { fechaInicio: 'asc' } });

  const ejemplo = {
    matricula: '2024-001',
    carrera: materias[0]?.carrera.nombre ?? 'Ingeniería en Sistemas',
    materia: materias[0]?.nombre ?? 'Cálculo I',
    periodo: periodos[0]?.nombre ?? '2026-A',
    valor: 85,
  };

  return crearLibroPlantillaCalificaciones({
    materias: materias.map((m) => ({ carrera: m.carrera.nombre, materia: m.nombre })),
    ejemplo,
  });
}

function esAdminGlobal(roles: string[]): boolean {
  return roles.includes(ROLES.ADMIN) || roles.includes(ROLES.COORDINADOR_GENERAL);
}

export async function importarCalificaciones(
  buffer: Buffer,
  filename: string,
  ejecutor: EjecutorContext,
): Promise<ResultadoImportacionCalificaciones> {
  const filas = await parsearArchivoCalificaciones(buffer, filename);

  let creadas = 0;
  let actualizadas = 0;
  const filasOk: ResultadoImportacionCalificaciones['filas'] = [];
  const errores: ResultadoImportacionCalificaciones['errores'] = [];

  for (let i = 0; i < filas.length; i++) {
    const numeroFila = i + 2; // fila 1 = encabezado
    const f = filas[i]!;
    const matricula = f.matricula?.trim() ?? '';
    try {
      const materiaNombre = f.materia?.trim();
      const periodoNombre = f.periodoAcademico?.trim();
      const carreraNombre = f.carrera?.trim();
      const valorRaw = f.valor?.trim();

      if (!matricula) {
        throw new Error('Falta la matrícula');
      }
      if (!materiaNombre) {
        throw new Error('Falta la materia');
      }
      if (!periodoNombre) {
        throw new Error('Falta el periodo académico');
      }
      if (valorRaw === undefined || valorRaw === '') {
        throw new Error('Falta el valor');
      }

      const valor = Number(valorRaw);
      if (
        !Number.isFinite(valor) ||
        valor < RANGO_CALIFICACION_MIN ||
        valor > RANGO_CALIFICACION_MAX
      ) {
        throw new Error(
          `El valor debe ser numérico entre ${RANGO_CALIFICACION_MIN} y ${RANGO_CALIFICACION_MAX}`,
        );
      }

      const alumno = await prisma.alumno.findUnique({ where: { matricula } });
      if (!alumno) {
        throw new Error(`Matrícula no encontrada: ${matricula}`);
      }

      // Permiso escalonado de edición sobre ESTE alumno (fila a fila, sin abortar el lote).
      const acceso = await resolverAccesoCalificaciones(alumno, ejecutor);
      if (!acceso.puedeEditar) {
        throw new Error('Sin permiso para editar calificaciones de este alumno');
      }

      if (carreraNombre) {
        const carrera = await prisma.carrera.findFirst({
          where: { nombre: carreraNombre },
          select: { id: true },
        });
        if (!carrera) {
          throw new Error(`Carrera no encontrada: ${carreraNombre}`);
        }
        if (carrera.id !== alumno.carreraId) {
          throw new Error('La carrera de la fila no coincide con la del alumno');
        }
      }

      const materia = await prisma.materia.findFirst({
        where: { carreraId: alumno.carreraId, nombre: materiaNombre },
        select: { id: true, activa: true },
      });
      if (!materia) {
        throw new Error(`La materia "${materiaNombre}" no existe en la carrera del alumno`);
      }
      if (!materia.activa) {
        throw new Error(`La materia "${materiaNombre}" está desactivada`);
      }

      const periodo = await prisma.periodoAcademico.findUnique({
        where: { nombre: periodoNombre },
      });
      if (!periodo) {
        throw new Error(`Periodo académico no encontrado: ${periodoNombre}`);
      }

      const valorRedondeado = redondear(valor);
      const existente = await prisma.calificacion.findUnique({
        where: {
          alumnoId_materiaId_periodoAcademicoId: {
            alumnoId: alumno.id,
            materiaId: materia.id,
            periodoAcademicoId: periodo.id,
          },
        },
      });

      if (existente) {
        await prisma.calificacion.update({
          where: { id: existente.id },
          data: { valor: valorRedondeado, registradoPorUserId: ejecutor.id },
        });
        actualizadas++;
      } else {
        await prisma.calificacion.create({
          data: {
            alumnoId: alumno.id,
            materiaId: materia.id,
            periodoAcademicoId: periodo.id,
            valor: valorRedondeado,
            registradoPorUserId: ejecutor.id,
          },
        });
        creadas++;
      }

      filasOk.push({
        fila: numeroFila,
        matricula,
        materia: materiaNombre,
        periodo: periodoNombre,
        valor: valorRedondeado,
      });
    } catch (err) {
      errores.push({
        fila: numeroFila,
        matricula,
        motivo: err instanceof Error ? err.message : 'Error desconocido',
      });
    }
  }

  return { creadas, actualizadas, filas: filasOk, errores };
}

export async function exportarCalificaciones(
  filtros: FiltrosExportacionCalificaciones,
  ejecutor: EjecutorContext,
): Promise<Buffer> {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  let carreraFilter = filtros.carrera;
  if (alcance) {
    if (filtros.carrera && filtros.carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const esAdmin = esAdminGlobal(ejecutor.roles);
  const esTutor = ejecutor.roles.includes(ROLES.TUTOR);
  const esAlumno = ejecutor.roles.includes(ROLES.ALUMNO);

  const ands: Prisma.CalificacionWhereInput[] = [];
  if (carreraFilter) {
    ands.push({ alumno: { carreraId: carreraFilter } });
  } else if (!esAdmin) {
    if (esTutor) {
      // El tutor solo exporta calificaciones de sus tutorados.
      ands.push({ alumno: { tutorUserId: ejecutor.id } });
    } else if (esAlumno) {
      // El alumno solo exporta sus propias calificaciones.
      ands.push({ alumno: { userId: ejecutor.id } });
    }
  }
  if (filtros.materia) {
    ands.push({ materiaId: filtros.materia });
  }
  if (filtros.periodoAcademico) {
    ands.push({ periodoAcademicoId: filtros.periodoAcademico });
  }
  if (filtros.matricula) {
    ands.push({ alumno: { matricula: { contains: filtros.matricula, mode: 'insensitive' } } });
  }
  if (filtros.alumno) {
    ands.push({
      alumno: {
        user: {
          OR: [
            { nombre: { contains: filtros.alumno, mode: 'insensitive' } },
            { apellidos: { contains: filtros.alumno, mode: 'insensitive' } },
          ],
        },
      },
    });
  }

  const calificaciones = await prisma.calificacion.findMany({
    where: ands.length > 0 ? { AND: ands } : {},
    include: {
      alumno: {
        include: {
          user: { select: { nombre: true, apellidos: true } },
          carrera: { select: { nombre: true } },
        },
      },
      materia: { select: { nombre: true } },
      periodoAcademico: { select: { nombre: true } },
    },
    orderBy: [
      { alumno: { matricula: 'asc' } },
      { materia: { nombre: 'asc' } },
      { periodoAcademico: { fechaInicio: 'asc' } },
    ],
  });

  const filas = calificaciones.map((c) => ({
    matricula: c.alumno.matricula,
    alumno: `${c.alumno.user.nombre} ${c.alumno.user.apellidos}`,
    carrera: c.alumno.carrera.nombre,
    materia: c.materia.nombre,
    periodoAcademico: c.periodoAcademico.nombre,
    valor: c.valor,
    fecha: c.fecha.toISOString().slice(0, 10),
  }));

  return crearLibroExportacionCalificaciones(filas);
}
