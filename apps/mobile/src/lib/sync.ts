export interface PendienteLocal {
  id: number;
  eventoId: string;
  qrUuid: string;
  syncUuid: string;
  fechaHoraLocal: string;
}

export interface ResultadoItem {
  index: number;
  resultado: 'creado' | 'ya_existente' | 'error';
  motivo?: string;
}

/** Repositorio local (SQLite) de la cola de asistencias pendientes. */
export interface RepoSync {
  obtenerPendientes(): Promise<PendienteLocal[]>;
  marcarSincronizado(id: number): Promise<void>;
  marcarError(id: number, motivo: string): Promise<void>;
}

/** Cliente API de sincronización en lote (POST /eventos/:id/asistencias/batch). */
export interface ApiSync {
  sincronizarBatch(
    eventoId: string,
    items: Array<{ qrUuid: string; syncUuid: string; fechaHoraLocal: string }>,
  ): Promise<ResultadoItem[]>;
}

export interface ResultadoSync {
  sincronizados: number;
  errores: number;
  eventos: number;
}

/**
 * Envía las asistencias pendientes agrupadas por evento.
 * - `creado` o `ya_existente` del servidor => éxito idempotente (se marca sincronizado).
 * - `error` con motivo => se marca error local (reintentable).
 * - Fallo de red en un evento => todos sus pendientes se marcan error (reintentables).
 */
export async function ejecutarSincronizacion(repo: RepoSync, api: ApiSync): Promise<ResultadoSync> {
  const pendientes = await repo.obtenerPendientes();

  const porEvento = new Map<string, PendienteLocal[]>();
  for (const p of pendientes) {
    const lista = porEvento.get(p.eventoId) ?? [];
    lista.push(p);
    porEvento.set(p.eventoId, lista);
  }

  let sincronizados = 0;
  let errores = 0;

  for (const [eventoId, items] of porEvento) {
    let resultados: ResultadoItem[];
    try {
      resultados = await api.sincronizarBatch(
        eventoId,
        items.map((i) => ({
          qrUuid: i.qrUuid,
          syncUuid: i.syncUuid,
          fechaHoraLocal: i.fechaHoraLocal,
        })),
      );
    } catch (err) {
      const motivo = err instanceof Error ? err.message : 'Error de red';
      for (const item of items) {
        await repo.marcarError(item.id, motivo);
      }
      errores += items.length;
      continue;
    }

    const porIndex = new Map(resultados.map((r) => [r.index, r]));
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx]!;
      const res = porIndex.get(idx);
      if (res?.resultado === 'creado' || res?.resultado === 'ya_existente') {
        await repo.marcarSincronizado(item.id);
        sincronizados++;
      } else if (res?.resultado === 'error') {
        await repo.marcarError(item.id, res.motivo ?? 'Error del servidor');
        errores++;
      }
      // Sin respuesta para el índice => permanece pendiente para reintentar.
    }
  }

  return { sincronizados, errores, eventos: porEvento.size };
}
