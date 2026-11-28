import { NextFunction, Request, Response } from 'express';
import {
  CreateInventoryMovementInput,
  ListInventoryMovementsQuery,
} from '../schemas/inventory.schema';
import { inventoryService } from '../services/inventory.service';
import { sendSuccess } from '../utils/response';

export const inventoryController = {
  async createMovement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateInventoryMovementInput;
      const movement = await inventoryService.createMovement(body, req.user!.id);
      sendSuccess(res, movement, 'Movimiento de inventario registrado correctamente', 201);
    } catch (err) {
      next(err);
    }
  },

  async listMovements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ListInventoryMovementsQuery;
      const movements = await inventoryService.listMovements(query);
      sendSuccess(res, movements, 'Kardex de movimientos de inventario', 200);
    } catch (err) {
      next(err);
    }
  },
};
