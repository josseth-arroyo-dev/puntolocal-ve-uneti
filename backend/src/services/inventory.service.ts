import { inventoryRepository } from '../repositories/inventory.repository';
import {
  CreateInventoryMovementInput,
  ListInventoryMovementsQuery,
} from '../schemas/inventory.schema';
import { InventoryMovementRecord } from '../types/domain';

export const inventoryService = {
  async createMovement(
    input: CreateInventoryMovementInput,
    userId: number,
  ): Promise<InventoryMovementRecord> {
    return inventoryRepository.createMovementTransactional({
      productId: input.product_id,
      userId,
      tipo: input.tipo,
      cantidad: input.cantidad,
      motivo: input.motivo,
    });
  },

  async listMovements(query: ListInventoryMovementsQuery): Promise<InventoryMovementRecord[]> {
    return inventoryRepository.findMovements({
      productId: query.product_id,
      tipo: query.tipo,
      fechaInicio: query.fecha_inicio,
      fechaFin: query.fecha_fin,
      limit: query.limit,
    });
  },
};
