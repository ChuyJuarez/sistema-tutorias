/**
 * Normaliza el contenido escaneado del QR a un qrUuid.
 * El QR codifica `uuid.firma` (Fase 5); se extrae el UUID ignorando la firma.
 */
export function parsearQrContenido(valor: string): string {
  const limpio = valor.trim();
  return limpio.split('.')[0] ?? limpio;
}

export function esUuidValido(valor: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor.trim());
}
