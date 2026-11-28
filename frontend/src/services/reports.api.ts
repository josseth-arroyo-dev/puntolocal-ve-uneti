import { DailySummaryReport, InventoryReport } from '../types/api';
import { apiRequest } from './httpClient';

export const reportsApi = {
  getDailySummary: (filters?: {
    fecha?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
  }) => apiRequest<DailySummaryReport>('/reports/daily-summary', { query: filters }),
  getInventoryReport: () => apiRequest<InventoryReport>('/reports/inventory'),
};
