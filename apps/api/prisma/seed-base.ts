import type { PrismaClient } from '@prisma/client';

import { CATALOGO_PERMISOS, PERMISOS_POR_ROL, ROLES_BASE } from '@sistema-tutorias/shared';

/** Crea (upsert) el catálogo de permisos, los roles base y sus asignaciones. Idempotente. */
export async function ensureRolesAndPermissions(prisma: PrismaClient): Promise<void> {
  for (const p of CATALOGO_PERMISOS) {
    await prisma.permission.upsert({
      where: { recurso_accion: { recurso: p.recurso, accion: p.accion } },
      update: { descripcion: p.descripcion },
      create: { recurso: p.recurso, accion: p.accion, descripcion: p.descripcion },
    });
  }

  for (const r of ROLES_BASE) {
    await prisma.role.upsert({
      where: { nombre: r.nombre },
      update: { descripcion: r.descripcion },
      create: { nombre: r.nombre, descripcion: r.descripcion },
    });
  }

  for (const r of ROLES_BASE) {
    const role = await prisma.role.findUniqueOrThrow({ where: { nombre: r.nombre } });
    const permisos = PERMISOS_POR_ROL[r.nombre] ?? [];
    for (const nombrePermiso of permisos) {
      const [recurso, accion] = nombrePermiso.split('.') as [string, string];
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { recurso_accion: { recurso, accion } },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }
}
