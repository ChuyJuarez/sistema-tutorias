import crypto from 'node:crypto';

import QRCode from 'qrcode';

function obtenerSecreto(): string {
  return process.env.JWT_ACCESS_SECRET ?? 'dev-only-qr-secret';
}

/** Firma un qrUuid para generar el token contenido en el QR (formato: uuid.firma). */
export function firmarQrUuid(uuid: string): string {
  const firma = crypto
    .createHmac('sha256', obtenerSecreto())
    .update(uuid)
    .digest('hex')
    .slice(0, 16);
  return `${uuid}.${firma}`;
}

/** Normaliza el contenido escaneado a un qrUuid (acepta "uuid" o "uuid.firma"). */
export function parsearQrContenido(valor: string): string {
  return valor.split('.')[0] ?? valor;
}

/** Genera el PNG del QR codificando el qrUuid firmado (sin datos personales). */
export async function generarQrPng(qrUuid: string): Promise<Buffer> {
  const contenido = firmarQrUuid(qrUuid);
  return QRCode.toBuffer(contenido, {
    type: 'png',
    width: 300,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}
