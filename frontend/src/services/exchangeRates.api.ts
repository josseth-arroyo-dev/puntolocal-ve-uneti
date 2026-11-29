import { ExchangeRate, ExchangeRateSyncResult } from '../types/api';
import { apiRequest } from './httpClient';

export const exchangeRatesApi = {
  getCurrent: () => apiRequest<ExchangeRate>('/exchange-rates/current'),
  getHistory: (limit = 20) =>
    apiRequest<ExchangeRate[]>('/exchange-rates', { query: { limit } }),
  create: (payload: { tasa_bs_por_usd: number; fuente?: string; fecha_referencia?: string }) =>
    apiRequest<ExchangeRate>('/exchange-rates', { method: 'POST', body: payload }),
  sync: () => apiRequest<ExchangeRateSyncResult>('/exchange-rates/sync', { method: 'POST' }),
};
