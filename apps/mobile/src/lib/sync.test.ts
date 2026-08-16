import { describe, expect, it, vi } from 'vitest';

import {
  ejecutarSincronizacion,
  type ApiSync,
  type PendienteLocal,
  type ResultadoItem,
} from './sync';

function crearRepo(pendientes: PendienteLocal[]) {
  const marcados: Array<{ id: number; estado: 'ok' | 'error'; motivo?: string }> = [];
  return {
    repo: {
      obtenerPendientes: vi.fn(async () => pendientes),
      marcarSincronizado: vi.fn(async (id: number) => {
        marcados.push({ id, estado: 'ok' });
      }),
      marcarError: vi.fn(async (id: number, motivo: string) => {
        marcados.push({ id, estado: 'error', motivo });
      }),
    },
    marcados,
  };
}

function pendiente(id: number, eventoId: string): PendienteLocal {
  return {
    id,
    eventoId,
    qrUuid: `qr-${id}`,
    syncUuid: `sync-${id}`,
    fechaHoraLocal: new Date().toISOString(),
  };
}

describe('ejecutarSincronizacion', () => {
  it('agrupa por evento y marca sincronizado los "creado" y "ya_existente"', async () => {
    const { repo, marcados } = crearRepo([
      pendiente(1, 'ev1'),
      pendiente(2, 'ev1'),
      pendiente(3, 'ev2'),
    ]);
    const api: ApiSync = {
      sincronizarBatch: vi.fn(async (eventoId: string): Promise<ResultadoItem[]> =>
        eventoId === 'ev1'
          ? [
              { index: 0, resultado: 'creado' },
              { index: 1, resultado: 'ya_existente' },
            ]
          : [{ index: 0, resultado: 'creado' }],
      ),
    };

    const r = await ejecutarSincronizacion(repo, api);

    expect(r.sincronizados).toBe(3);
    expect(r.errores).toBe(0);
    expect(repo.marcarSincronizado).toHaveBeenCalledTimes(3);
    expect(marcados.every((m) => m.estado === 'ok')).toBe(true);
    // un lote por evento
    expect(api.sincronizarBatch).toHaveBeenCalledTimes(2);
  });

  it('marca error con motivo los items que el servidor rechaza', async () => {
    const { repo, marcados } = crearRepo([pendiente(1, 'ev1'), pendiente(2, 'ev1')]);
    const api: ApiSync = {
      sincronizarBatch: vi.fn(async (): Promise<ResultadoItem[]> => [
        { index: 0, resultado: 'creado' },
        { index: 1, resultado: 'error', motivo: 'Alumno no encontrado' },
      ]),
    };

    const r = await ejecutarSincronizacion(repo, api);

    expect(r.sincronizados).toBe(1);
    expect(r.errores).toBe(1);
    expect(marcados[0]).toEqual({ id: 1, estado: 'ok' });
    expect(marcados[1]).toEqual({ id: 2, estado: 'error', motivo: 'Alumno no encontrado' });
  });

  it('si el lote falla por red, marca error todos los pendientes de ese evento', async () => {
    const { repo, marcados } = crearRepo([pendiente(1, 'ev1'), pendiente(2, 'ev1')]);
    const api: ApiSync = {
      sincronizarBatch: vi.fn(async () => {
        throw new Error('Network request failed');
      }),
    };

    const r = await ejecutarSincronizacion(repo, api);

    expect(r.errores).toBe(2);
    expect(r.sincronizados).toBe(0);
    expect(marcados).toEqual([
      { id: 1, estado: 'error', motivo: 'Network request failed' },
      { id: 2, estado: 'error', motivo: 'Network request failed' },
    ]);
  });

  it('deja pendiente sin tocar un item sin respuesta del servidor', async () => {
    const { repo, marcados } = crearRepo([pendiente(1, 'ev1'), pendiente(2, 'ev1')]);
    const api: ApiSync = {
      sincronizarBatch: vi.fn(async (): Promise<ResultadoItem[]> => [
        { index: 0, resultado: 'creado' },
      ]),
    };

    const r = await ejecutarSincronizacion(repo, api);

    expect(r.sincronizados).toBe(1);
    // el item 2 no tiene respuesta: no se marca ni como ok ni error
    expect(marcados).toHaveLength(1);
  });
});
