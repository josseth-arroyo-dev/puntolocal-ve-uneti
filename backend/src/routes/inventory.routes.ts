import { Router } from 'express';
import { inventoryController } from '../controllers/inventory.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createInventoryMovementSchema,
  listInventoryMovementsQuerySchema,
} from '../schemas/inventory.schema';

export const inventoryRouter = Router();

inventoryRouter.use(authenticate, authorize('ADMIN'));

inventoryRouter.post(
  '/movements',
  validate({ body: createInventoryMovementSchema }),
  inventoryController.createMovement,
);
inventoryRouter.get(
  '/movements',
  validate({ query: listInventoryMovementsQuerySchema }),
  inventoryController.listMovements,
);
