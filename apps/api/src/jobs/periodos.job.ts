import cron from 'node-cron';

import { activarPeriodosVencidos } from '../modules/periodos/periodos.service';

let started = false;

/**
 * Programa el job diario de activación automática de periodos académicos.
 *
 * Para desactivarlo (solo disparo manual), define la variable de entorno:
 *   PERIODOS_AUTO_ACTIVACION_ENABLED=false
 */
export function startSchedulers(): void {
  if (started) {
    return;
  }
  started = true;

  const habilitado = process.env.PERIODOS_AUTO_ACTIVACION_ENABLED !== 'false';
  if (!habilitado) {
    console.log(
      '[jobs] Auto-activación de periodos DESACTIVADA (PERIODOS_AUTO_ACTIVACION_ENABLED=false). Solo manual.',
    );
    return;
  }

  // Revisión diaria a las 00:05.
  cron.schedule('5 0 * * *', async () => {
    try {
      const activados = await activarPeriodosVencidos();
      if (activados.length > 0) {
        console.log('[jobs] Periodos activados automáticamente:', JSON.stringify(activados));
      }
    } catch (err) {
      console.error('[jobs] Error al activar periodos:', err);
    }
  });

  // También al arrancar, para periodos que ya vencieron mientras el API estuvo apagado.
  setTimeout(() => {
    activarPeriodosVencidos().catch((err) =>
      console.error('[jobs] Error al activar periodos (arranque):', err),
    );
  }, 5000);

  console.log(
    '[jobs] Job diario de activación de periodos programado (00:05). Desactivar con PERIODOS_AUTO_ACTIVACION_ENABLED=false',
  );
}
