import 'dotenv/config';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ROLES } from '@sistema-tutorias/shared';

import { generarPasswordAleatoria, hashPassword } from '../src/lib/passwords';
import { prisma } from '../src/lib/prisma';
import { ensureRolesAndPermissions } from '../prisma/seed-base';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CREDENCIALES_PATH = path.join(REPO_ROOT, 'docs', 'CREDENCIALES-INICIALES.md');

/**
 * Bootstrap del Administrador inicial.
 * Idempotente: si ya existe un usuario con rol admin, no hace nada.
 */
async function main(): Promise<void> {
  const existing = await prisma.userRole.findFirst({
    where: { role: { nombre: ROLES.ADMIN } },
    include: { user: true },
  });

  if (existing) {
    console.log('[bootstrap-admin] Ya existe un administrador. No se hace nada.');
    return;
  }

  // Asegura que exista el rol admin (y los roles/permisos base) antes de crear el usuario.
  await ensureRolesAndPermissions(prisma);

  const email = (process.env.ADMIN_EMAIL ?? 'admin@sistema-tutorias.local').toLowerCase();
  const password = generarPasswordAleatoria(24);
  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      nombre: 'Administrador',
      apellidos: 'Inicial',
      debeCambiarPassword: true,
      roles: { create: { role: { connect: { nombre: ROLES.ADMIN } } } },
    },
  });

  fs.mkdirSync(path.dirname(CREDENCIALES_PATH), { recursive: true });
  fs.appendFileSync(
    CREDENCIALES_PATH,
    `\n## Credenciales iniciales — generadas el ${new Date().toISOString()}\n\n- Correo: \`${user.email}\`\n- Contraseña: \`${password}\`\n\n> **IMPORTANTE:** guarda estas credenciales en un lugar seguro y cambia la contraseña en el primer inicio de sesión. Este archivo NO debe versionarse.\n`,
  );

  console.log('\n==============================================================');
  console.log('  ADMINISTRADOR INICIAL CREADO');
  console.log(`  Correo:     ${user.email}`);
  console.log(`  Contraseña: ${password}`);
  console.log('  Debes cambiarla en tu primer inicio de sesión.');
  console.log('  Guarda estas credenciales en un lugar seguro.');
  console.log('  Respaldo local (NO versionado): docs/CREDENCIALES-INICIALES.md');
  console.log('==============================================================\n');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
