import crypto from 'node:crypto';

import bcrypt from 'bcrypt';

const COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Genera una contraseña aleatoria segura (alta entropía, sin caracteres ambiguos). */
export function generarPasswordAleatoria(longitud = 24): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-';
  const bytes = crypto.randomBytes(longitud);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
