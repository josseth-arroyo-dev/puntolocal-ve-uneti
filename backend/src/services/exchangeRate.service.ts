import { AppError } from '../middlewares/errorHandler';
import { exchangeRateRepository } from '../repositories/exchangeRate.repository';
import { CreateExchangeRateInput } from '../schemas/exchangeRate.schema';
import { ExchangeRateRecord } from '../types/domain';
import { getCaracasDateString, round4 } from '../utils/caracasTime';

export const exchangeRateService = {
  async getCurrentRate(): Promise<ExchangeRateRecord> {
    const current = await exchangeRateRepository.findCurrent();
    if (!current) {
      throw new AppError(
        404,
        'TASA_BCV_NO_CONFIGURADA',
        'No existe una tasa BCV vigente configurada en el sistema',
      );
    }
    return current;
  },

  async getHistory(limit = 50): Promise<ExchangeRateRecord[]> {
    return exchangeRateRepository.findHistory(limit);
  },

  async updateRate(input: CreateExchangeRateInput, userId: number): Promise<ExchangeRateRecord> {
    const fechaHoyVe = getCaracasDateString();
    const fechaReferencia = input.fecha_referencia ?? fechaHoyVe;

    return exchangeRateRepository.createAndSetCurrent({
      tasaBsPorUsd: round4(input.tasa_bs_por_usd),
      fuente: 'BCV_MANUAL',
      fechaReferencia,
      userId,
      referenceTodayVe: fechaHoyVe,
    });
  },
};
