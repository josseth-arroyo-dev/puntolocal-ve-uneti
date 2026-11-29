import { env } from '../config/env';
import { exchangeRateRepository } from '../repositories/exchangeRate.repository';
import { ExchangeRateSyncResult } from '../types/domain';
import {
  extractCaracasDateFromIso,
  getCaracasDateString,
  round4,
} from '../utils/caracasTime';
import { logger } from '../utils/logger';

interface DolarApiResponse {
  promedio?: number | string;
  fechaActualizacion?: string;
}

export interface SyncBcvOptions {
  triggeredByUserId?: number | null;
  now?: Date;
  fetchImpl?: typeof fetch;
  apiUrl?: string;
  timeoutMs?: number;
}

export const exchangeRateSyncService = {
  async syncFromExternalApi(options: SyncBcvOptions = {}): Promise<ExchangeRateSyncResult> {
    const now = options.now ?? new Date();
    const hoyVe = getCaracasDateString(now);
    const fetchFn = options.fetchImpl ?? fetch;
    const apiUrl = options.apiUrl ?? env.BCV_API_URL;
    const timeoutMs = options.timeoutMs ?? env.BCV_SYNC_TIMEOUT_MS;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(apiUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`API BCV respondió HTTP ${response.status}`);
      }

      const payload = (await response.json()) as DolarApiResponse;
      const rawPromedio = Number(payload?.promedio);
      if (!Number.isFinite(rawPromedio) || rawPromedio <= 0) {
        throw new Error('Respuesta de API BCV inválida: campo "promedio" ausente o <= 0');
      }

      const tasaApi = round4(rawPromedio);
      const fechaApi = extractCaracasDateFromIso(payload?.fechaActualizacion) ?? hoyVe;
      const apiDesactualizada = fechaApi < hoyVe;

      const current = await exchangeRateRepository.findCurrent(hoyVe);

      // Regla anti-sobrescritura #1:
      // Si hoy ya existe una tasa manual registrada y la API externa aún trae una fecha anterior, conservar la manual.
      if (
        current &&
        current.fuente === 'BCV_MANUAL' &&
        current.fecha_referencia === hoyVe &&
        apiDesactualizada
      ) {
        return {
          tasa_vigente: current,
          actualizada: false,
          fuente_api_fecha: fechaApi,
          advertencia_desactualizada: true,
          mensaje: `La API externa aún reporta fecha ${fechaApi} (anterior a hoy ${hoyVe}); se conserva la tasa manual registrada hoy.`,
        };
      }

      // Regla anti-duplicado #2:
      // Si la tasa y la fecha coinciden exactamente con la vigente, no insertar fila repetida.
      if (
        current &&
        round4(current.tasa_bs_por_usd) === tasaApi &&
        current.fecha_referencia === fechaApi
      ) {
        return {
          tasa_vigente: current,
          actualizada: false,
          fuente_api_fecha: fechaApi,
          advertencia_desactualizada: apiDesactualizada,
          mensaje: apiDesactualizada
            ? `La tasa BCV (${tasaApi.toFixed(4)}) ya está vigente, pero corresponde al ${fechaApi} (anterior a hoy).`
            : `La tasa BCV (${tasaApi.toFixed(4)}) ya se encontraba sincronizada y vigente para hoy.`,
        };
      }

      // Insertar nueva tasa externa atómicamente
      const created = await exchangeRateRepository.createAndSetCurrent({
        tasaBsPorUsd: tasaApi,
        fuente: 'BCV_API',
        fechaReferencia: fechaApi,
        userId: options.triggeredByUserId ?? null,
        referenceTodayVe: hoyVe,
      });

      logger.info('Tasa BCV sincronizada desde API externa', {
        tasa: created.tasa_bs_por_usd,
        fechaReferencia: created.fecha_referencia,
        estaDesactualizada: created.esta_desactualizada,
      });

      return {
        tasa_vigente: created,
        actualizada: true,
        fuente_api_fecha: fechaApi,
        advertencia_desactualizada: apiDesactualizada,
        mensaje: apiDesactualizada
          ? `Tasa BCV sincronizada (${tasaApi.toFixed(4)}), pero su fecha de publicación es ${fechaApi} (anterior a hoy).`
          : `Tasa BCV sincronizada correctamente desde API oficial (${tasaApi.toFixed(4)}).`,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      logger.warn('Sincronización BCV externa omitida (modo offline o fallo temporal)', {
        apiUrl,
        errorMessage: errMsg,
      });

      const fallbackCurrent = await exchangeRateRepository.findCurrent(hoyVe).catch(() => null);
      return {
        tasa_vigente: fallbackCurrent,
        actualizada: false,
        fuente_api_fecha: null,
        advertencia_desactualizada: fallbackCurrent ? fallbackCurrent.esta_desactualizada : true,
        mensaje:
          'No se pudo contactar la API BCV (sin conexión o tiempo de espera agotado). Se conserva la última tasa guardada localmente.',
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
