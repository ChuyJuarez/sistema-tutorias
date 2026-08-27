import { describe, expect, it } from 'vitest';

import { esUrlValida, normalizarUrl, resolverUrlBase } from './api-config-core';

describe('normalizarUrl', () => {
  it('recorta espacios y quita la barra final', () => {
    expect(normalizarUrl('  https://api.midominio.com/  ')).toBe('https://api.midominio.com');
    expect(normalizarUrl('http://localhost:3000///')).toBe('http://localhost:3000');
  });
});

describe('esUrlValida', () => {
  it('acepta http/https con host', () => {
    expect(esUrlValida('https://api.midominio.com')).toBe(true);
    expect(esUrlValida('http://localhost:3000')).toBe(true);
    expect(esUrlValida('http://192.168.1.10:3000')).toBe(true);
  });

  it('rechaza esquemas, vacíos o espacios', () => {
    expect(esUrlValida('ftp://host')).toBe(false);
    expect(esUrlValida('midominio.com')).toBe(false);
    expect(esUrlValida('')).toBe(false);
    expect(esUrlValida('http:// host')).toBe(false);
  });
});

describe('resolverUrlBase', () => {
  it('prioriza el valor guardado por el usuario sobre el por defecto', () => {
    expect(resolverUrlBase('https://a.com', 'https://b.com')).toBe('https://a.com');
  });

  it('usa el valor por defecto si no hay valor guardado', () => {
    expect(resolverUrlBase(null, 'https://b.com')).toBe('https://b.com');
    expect(resolverUrlBase('  ', 'https://b.com/')).toBe('https://b.com');
  });

  it('devuelve null (sin configurar) si no hay guardado ni por defecto', () => {
    expect(resolverUrlBase(null, '')).toBeNull();
    expect(resolverUrlBase('', '   ')).toBeNull();
  });
});
