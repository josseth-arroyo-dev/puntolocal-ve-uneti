import { CurrencyCode, SaleDetail, SaleStatus, SaleSummary } from '../types/api';
import { apiRequest } from './httpClient';

export interface CreateSalePayload {
  cliente_nombre?: string;
  cliente_documento?: string | null;
  items: Array<{ product_id: number; cantidad: number }>;
  pagos: Array<{
    payment_method_id: number;
    moneda: CurrencyCode;
    monto_original: number;
    referencia?: string | null;
  }>;
}

export const salesApi = {
  create: (payload: CreateSalePayload) =>
    apiRequest<SaleDetail>('/sales', { method: 'POST', body: payload }),
  list: (filters?: {
    fecha_inicio?: string;
    fecha_fin?: string;
    estado?: SaleStatus;
    search?: string;
    limit?: number;
  }) => apiRequest<SaleSummary[]>('/sales', { query: filters }),
  getById: (id: number) => apiRequest<SaleDetail>(`/sales/${id}`),
  cancel: (id: number, motivo_anulacion: string) =>
    apiRequest<SaleDetail>(`/sales/${id}/cancel`, {
      method: 'POST',
      body: { motivo_anulacion },
    }),
};
