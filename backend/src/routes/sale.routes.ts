import { Router } from 'express';
import { saleController } from '../controllers/sale.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { cancelSaleSchema, createSaleSchema, listSalesQuerySchema } from '../schemas/sale.schema';
import { idParamSchema } from '../schemas/user.schema';

export const saleRouter = Router();

saleRouter.use(authenticate);

saleRouter.post(
  '/',
  authorize('ADMIN', 'CAJERO'),
  validate({ body: createSaleSchema }),
  saleController.create,
);
saleRouter.get(
  '/',
  authorize('ADMIN', 'CAJERO'),
  validate({ query: listSalesQuerySchema }),
  saleController.list,
);
saleRouter.get(
  '/:id',
  authorize('ADMIN', 'CAJERO'),
  validate({ params: idParamSchema }),
  saleController.getById,
);
saleRouter.post(
  '/:id/cancel',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: cancelSaleSchema }),
  saleController.cancel,
);
