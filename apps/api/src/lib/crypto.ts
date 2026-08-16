import crypto from 'node:crypto';

const PREFIJO = 'enc:v1:';

function obtenerClave(): Buffer {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex) {
    throw new Error('Falta la variable de entorno ENCRYPTION_KEY (64 caracteres hex = 32 bytes)');
  }
  const clave = Buffer.from(hex, 'hex');
  if (clave.length !== 32) {
    throw new Error('ENCRYPTION_KEY debe ser 64 caracteres hex (32 bytes)');
  }
  return clave;
}

/** Cifra un texto con AES-256-GCM. Formato: enc:v1:<iv>:<tag>:<cifrado> (hex). */
export function encryptarTexto(texto: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', obtenerClave(), iv);
  const cifrado = Buffer.concat([cipher.update(texto, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIJO}${iv.toString('hex')}:${tag.toString('hex')}:${cifrado.toString('hex')}`;
}

/**
 * Descifra un texto cifrado con encryptarTexto. Si el payload no tiene el prefijo
 * (registros antiguos en claro), lo devuelve tal cual.
 */
export function desencriptarTexto(payload: string): string {
  if (!payload.startsWith(PREFIJO)) {
    return payload;
  }
  const cuerpo = payload.slice(PREFIJO.length);
  const [ivHex, tagHex, dataHex] = cuerpo.split(':');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('Payload de cifrado inválido');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    obtenerClave(),
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString(
    'utf8',
  );
}
