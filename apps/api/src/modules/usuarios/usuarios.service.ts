import crypto from 'node:crypto';

import type { Prisma } from '@prisma/client';
import { ROLES } from '@sistema-tutorias/shared';
import type {
  UsuarioAdmin,
  UsuarioCreateInput,
  UsuarioUpdateInput,
} from '@sistema-tutorias/shared';

import { HttpError } from '../../lib/http-error';
import { generarPasswordAleatoria, hashPassword } from '../../lib/passwords';
import { prisma } from '../../lib/prisma';
import { getAlcanceCarrera } from '../../lib/scoping';
import { revokeAllUserSessions } from '../../lib/session-store';

export interface EjecutorContext {
  id: string;
  roles: string[];
}

const ROLES_CON_CARRERA = [ROLES.TUTOR, ROLES.ALUMNO, ROLES.COORDINADOR_CARRERA] as const;
const ROLES_CC_PUEDE_CREAR = [ROLES.TUTOR, ROLES.ALUMNO, ROLES.TOMADOR_ASISTENCIA] as const;

type UserAdminRow = Prisma.UserGetPayload<{
  include: {
    roles: { include: { role: true } };
    alumno: { include: { carrera: { select: { id: true; nombre: true } } } };
    tutor: { include: { carrera: { select: { id: true; nombre: true } } } };
  };
}>;

function mapearUsuario(row: UserAdminRow): UsuarioAdmin {
  const carrera = row.alumno?.carrera ?? row.tutor?.carrera ?? null;
  return {
    id: row.id,
    email: row.email,
    nombre: row.nombre,
    apellidos: row.apellidos,
    activo: row.activo,
    debeCambiarPassword: row.debeCambiarPassword,
    createdAt: row.createdAt.toISOString(),
    roles: row.roles.map((ur) => ({ id: ur.role.id, nombre: ur.role.nombre })),
    carrera,
    alumno: row.alumno
      ? {
          id: row.alumno.id,
          userId: row.alumno.userId,
          carreraId: row.alumno.carreraId,
          matricula: row.alumno.matricula,
          semestre: row.alumno.semestre,
          estado: row.alumno.estado,
          tutorUserId: row.alumno.tutorUserId,
          qrUuid: row.alumno.qrUuid,
        }
      : null,
    tutor: row.tutor ? { userId: row.tutor.userId, carreraId: row.tutor.carreraId } : null,
  };
}

const includeUsuarioAdmin = {
  roles: { include: { role: true } },
  alumno: { include: { carrera: { select: { id: true, nombre: true } } } },
  tutor: { include: { carrera: { select: { id: true, nombre: true } } } },
} satisfies Prisma.UserInclude;

export interface ListaUsuariosParams {
  page: number;
  pageSize: number;
  carrera?: string;
  rol?: string;
  estado?: 'activo' | 'inactivo';
  q?: string;
}

export async function listarUsuarios(params: ListaUsuariosParams, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);

  let carreraFilter = params.carrera;
  if (alcance) {
    if (params.carrera && params.carrera !== alcance) {
      throw new HttpError(403, 'No tienes acceso a esa carrera');
    }
    carreraFilter = alcance;
  }

  const ands: Prisma.UserWhereInput[] = [];
  if (carreraFilter) {
    ands.push({
      OR: [{ tutor: { carreraId: carreraFilter } }, { alumno: { carreraId: carreraFilter } }],
    });
  }
  if (params.rol) {
    ands.push({ roles: { some: { role: { nombre: params.rol } } } });
  }
  if (params.estado) {
    ands.push({ activo: params.estado === 'activo' });
  }
  if (params.q) {
    ands.push({
      OR: [
        { nombre: { contains: params.q, mode: 'insensitive' } },
        { apellidos: { contains: params.q, mode: 'insensitive' } },
        { email: { contains: params.q, mode: 'insensitive' } },
        { alumno: { matricula: { contains: params.q, mode: 'insensitive' } } },
      ],
    });
  }
  const where: Prisma.UserWhereInput = ands.length > 0 ? { AND: ands } : {};

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: includeUsuarioAdmin,
      orderBy: { createdAt: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: items.map(mapearUsuario),
    total,
    page: params.page,
    pageSize: params.pageSize,
  };
}

export async function crearUsuario(input: UsuarioCreateInput, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);

  if (alcance) {
    const invalidos = input.roles.filter(
      (r) => !(ROLES_CC_PUEDE_CREAR as readonly string[]).includes(r),
    );
    if (invalidos.length > 0) {
      throw new HttpError(403, `No puedes crear usuarios con el rol: ${invalidos.join(', ')}`);
    }
    if (!input.carreraId) {
      throw new HttpError(400, 'Debes indicar la carrera del usuario');
    }
    if (input.carreraId !== alcance) {
      throw new HttpError(403, 'Solo puedes crear usuarios de tu propia carrera');
    }
  }

  const necesitaCarrera = input.roles.some((r) =>
    (ROLES_CON_CARRERA as readonly string[]).includes(r),
  );
  if (necesitaCarrera && !input.carreraId) {
    throw new HttpError(400, 'El rol seleccionado requiere indicar la carrera');
  }
  if (input.roles.includes(ROLES.ALUMNO) && !input.matricula) {
    throw new HttpError(400, 'La matrícula es obligatoria para alumnos');
  }

  const existe = await prisma.user.findUnique({ where: { email: input.email } });
  if (existe) {
    throw new HttpError(409, 'Ya existe un usuario con ese correo');
  }

  if (input.roles.includes(ROLES.COORDINADOR_CARRERA) && input.carreraId) {
    const carrera = await prisma.carrera.findUnique({ where: { id: input.carreraId } });
    if (carrera?.coordinadorUserId) {
      throw new HttpError(409, 'La carrera ya tiene un coordinador asignado');
    }
  }

  const contrasenaTemporal = generarPasswordAleatoria(12);
  const passwordHash = await hashPassword(contrasenaTemporal);

  const user = await prisma.$transaction(async (tx) => {
    const nuevo = await tx.user.create({
      data: {
        email: input.email,
        nombre: input.nombre,
        apellidos: input.apellidos,
        passwordHash,
        debeCambiarPassword: true,
        roles: {
          create: input.roles.map((rol) => ({ role: { connect: { nombre: rol } } })),
        },
      },
    });

    if (input.carreraId && input.roles.includes(ROLES.TUTOR)) {
      await tx.tutor.create({ data: { userId: nuevo.id, carreraId: input.carreraId } });
    }
    if (input.carreraId && input.roles.includes(ROLES.ALUMNO)) {
      await tx.alumno.create({
        data: {
          userId: nuevo.id,
          carreraId: input.carreraId,
          matricula: input.matricula!,
          semestre: input.semestreInicial ?? 1,
          tutorUserId: input.tutorUserId,
          qrUuid: crypto.randomUUID(),
        },
      });
    }
    if (input.carreraId && input.roles.includes(ROLES.COORDINADOR_CARRERA)) {
      await tx.carrera.update({
        where: { id: input.carreraId },
        data: { coordinadorUserId: nuevo.id },
      });
    }
    return nuevo;
  });

  const completo = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    include: includeUsuarioAdmin,
  });

  return { usuario: mapearUsuario(completo), contrasenaTemporal };
}

export async function editarUsuario(
  id: string,
  input: UsuarioUpdateInput,
  ejecutor: EjecutorContext,
) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const objetivo = await prisma.user.findUnique({
    where: { id },
    include: { roles: { include: { role: true } }, alumno: true, tutor: true },
  });
  if (!objetivo) {
    throw new HttpError(404, 'Usuario no encontrado');
  }

  if (alcance) {
    const enCarrera =
      objetivo.alumno?.carreraId === alcance || objetivo.tutor?.carreraId === alcance;
    if (!enCarrera) {
      throw new HttpError(403, 'No puedes editar usuarios de otra carrera');
    }
    const rolesFinales = input.roles ?? objetivo.roles.map((ur) => ur.role.nombre);
    const invalidos = rolesFinales.filter(
      (r) => !(ROLES_CC_PUEDE_CREAR as readonly string[]).includes(r),
    );
    if (invalidos.length > 0) {
      throw new HttpError(403, `No puedes asignar el rol: ${invalidos.join(', ')}`);
    }
  }

  if (input.email && input.email !== objetivo.email) {
    const existe = await prisma.user.findUnique({ where: { email: input.email } });
    if (existe) {
      throw new HttpError(409, 'Ya existe un usuario con ese correo');
    }
  }

  const rolesFinales = input.roles;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        email: input.email,
        nombre: input.nombre,
        apellidos: input.apellidos,
        activo: input.activo,
      },
    });

    if (rolesFinales) {
      const roles = await tx.role.findMany({ where: { nombre: { in: rolesFinales } } });
      const rolesMap = new Map(roles.map((r) => [r.nombre, r.id]));

      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: rolesFinales.map((rol) => ({ userId: id, roleId: rolesMap.get(rol)! })),
      });

      const tieneTutor = rolesFinales.includes(ROLES.TUTOR);
      const tieneAlumno = rolesFinales.includes(ROLES.ALUMNO);

      if (tieneTutor && !objetivo.tutor) {
        if (!input.carreraId) {
          throw new HttpError(400, 'Debes indicar la carrera del tutor');
        }
        await tx.tutor.create({ data: { userId: id, carreraId: input.carreraId } });
      }
      if (!tieneTutor && objetivo.tutor) {
        await tx.tutor.delete({ where: { userId: id } });
      }

      if (tieneAlumno && !objetivo.alumno) {
        if (!input.carreraId) {
          throw new HttpError(400, 'Debes indicar la carrera del alumno');
        }
        await tx.alumno.create({
          data: {
            userId: id,
            carreraId: input.carreraId,
            matricula: input.matricula ?? `M-${crypto.randomUUID().slice(0, 6)}`,
            semestre: input.semestreInicial ?? 1,
            qrUuid: crypto.randomUUID(),
          },
        });
      }
      if (!tieneAlumno && objetivo.alumno) {
        await tx.alumno.delete({ where: { userId: id } });
      }
    }

    if (input.carreraId) {
      if (objetivo.tutor) {
        await tx.tutor.update({ where: { userId: id }, data: { carreraId: input.carreraId } });
      }
      if (objetivo.alumno) {
        await tx.alumno.update({ where: { userId: id }, data: { carreraId: input.carreraId } });
      }
    }
  });

  const completo = await prisma.user.findUniqueOrThrow({
    where: { id },
    include: includeUsuarioAdmin,
  });
  return mapearUsuario(completo);
}

export async function restablecerPassword(id: string, ejecutor: EjecutorContext) {
  const alcance = await getAlcanceCarrera(ejecutor.id, ejecutor.roles);
  const objetivo = await prisma.user.findUnique({
    where: { id },
    include: { roles: { include: { role: true } }, tutor: true, alumno: true },
  });
  if (!objetivo) {
    throw new HttpError(404, 'Usuario no encontrado');
  }

  if (alcance) {
    const enCarrera =
      objetivo.alumno?.carreraId === alcance || objetivo.tutor?.carreraId === alcance;
    const esTutorAlumno = objetivo.roles.some((ur) =>
      ([ROLES.TUTOR, ROLES.ALUMNO] as readonly string[]).includes(ur.role.nombre),
    );
    if (!enCarrera || !esTutorAlumno) {
      throw new HttpError(403, 'No puedes restablecer la contraseña de este usuario');
    }
  }

  const contrasenaTemporal = generarPasswordAleatoria(12);
  const passwordHash = await hashPassword(contrasenaTemporal);

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { passwordHash, debeCambiarPassword: true } }),
    prisma.passwordResetLog.create({ data: { userId: id, ejecutadoPor: ejecutor.id } }),
  ]);
  await revokeAllUserSessions(id);

  return { email: objetivo.email, contrasenaTemporal, debeCambiarPassword: true };
}
