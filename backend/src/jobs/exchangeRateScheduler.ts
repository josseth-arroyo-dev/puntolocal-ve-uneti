import { env } from '../config/env';
import { exchangeRateSyncService } from '../services/exchangeRateSync.service';
import { getCaracasHourMinute } from '../utils/caracasTime';
import { logger } from '../utils/logger';

const SCHEDULED_HOURS = new Set([9, 13]); // 09:00 AM y 01:00 PM hora America/Caracas
const CHECK_INTERVAL_MS = 60_000;

export function startExchangeRateScheduler(): () => void {
  if (!env.BCV_AUTO_SYNC_ENABLED || env.NODE_ENV === 'test' || process.env.VITEST === 'true') {
    return () => {};
  }

  let lastExecutedSlot: string | null = null;
  let running = false;

  const triggerSync = (reason: string) => {
    if (running) return;
    running = true;
    void exchangeRateSyncService
      .syncFromExternalApi({ triggeredByUserId: null })
      .then((result) => {
        logger.info('Ejecución programada de sincronización BCV finalizada', {
          reason,
          actualizada: result.actualizada,
          fuenteApiFecha: result.fuente_api_fecha,
          advertenciaDesactualizada: result.advertencia_desactualizada,
        });
      })
      .catch((err) => {
        logger.warn('Error controlado en scheduler BCV', {
          reason,
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      })
      .finally(() => {
        running = false;
      });
  };

  // 1. Sincronización silenciosa no bloqueante al iniciar el servidor
  triggerSync('startup');

  // 2. Verificación cada 60 segundos para disparar exactamente a las 09:00 y 13:00 (America/Caracas)
  const intervalId = setInterval(() => {
    const { date, hour, minute } = getCaracasHourMinute();
    if (SCHEDULED_HOURS.has(hour) && minute === 0) {
      const slot = `${date}-${String(hour).padStart(2, '0')}`;
      if (lastExecutedSlot !== slot) {
        lastExecutedSlot = slot;
        triggerSync(`scheduled-${slot}`);
      }
    }
  }, CHECK_INTERVAL_MS);

  intervalId.unref();

  return () => {
    clearInterval(intervalId);
  };
}
