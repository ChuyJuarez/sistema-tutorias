import { describe, expect, it } from 'vitest';

import { esUuidValido, parsearQrContenido } from './qr';

describe('parsearQrContenido', () => {
  it('extrae el UUID de un contenido firmado (uuid.firma)', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(parsearQrContenido(`${uuid}.abc123def456`)).toBe(uuid);
  });

  it('devuelve el UUID tal cual si no trae firma', () => {
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(parsearQrContenido(uuid)).toBe(uuid);
  });

  it('quita espacios alrededor', () => {
    expect(parsearQrContenido('  123e4567-e89b-12d3-a456-426614174000  ')).toBe(
      '123e4567-e89b-12d3-a456-426614174000',
    );
  });
});

describe('esUuidValido', () => {
  it('acepta un UUID v4', () => {
    expect(esUuidValido('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
  });

  it('rechaza cadenas que no son UUID', () => {
    expect(esUuidValido('no-es-un-uuid')).toBe(false);
    expect(esUuidValido('123e4567')).toBe(false);
    expect(esUuidValido('')).toBe(false);
  });
});
