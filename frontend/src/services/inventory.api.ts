import { InventoryMovement, InventoryMovementType } from '../types/api';
import { apiRequest } from './httpClient';

export const inventoryApi = {
  listMovements: (filters?: {
    product_id?: number;
    tipo?: InventoryMovementType;
    fecha_inicio?: string;
    fecha_fin?: string;
    limit?: number;
  }) => apiRequest<InventoryMovement[]>('/inventory/movements', { query: filters }),
  createMovement: (payload: {
    product_id: number;
    tipo: 'ENTRADA' | 'AJUSTE';
    cantidad: number;
    motivo: string;
  }) => apiRequest<InventoryMovement>('/inventory/movements', { method: 'POST', body: payload }),
};
