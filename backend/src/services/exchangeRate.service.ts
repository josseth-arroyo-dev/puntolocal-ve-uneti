import { AppError } from '../middlewares/errorHandler';
import { exchangeRateRepository } from '../repositories/exchangeRate.repository';
import { CreateExchangeRateInput } from '../schemas/exchangeRate.schema';
import { ExchangeRateRecord } from '../types/domain';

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
    return exchangeRateRepository.createAndSetCurrent({
      tasaBsPorUsd: input.tasa_bs_por_usd,
      fuente: input.fuente,
      userId,
    });
  },
};
