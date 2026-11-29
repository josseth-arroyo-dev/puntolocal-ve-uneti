import { Router } from 'express';
import { exchangeRateController } from '../controllers/exchangeRate.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createExchangeRateSchema,
  listExchangeRatesQuerySchema,
} from '../schemas/exchangeRate.schema';

export const exchangeRateRouter = Router();

exchangeRateRouter.use(authenticate);

exchangeRateRouter.get('/current', authorize('ADMIN', 'CAJERO'), exchangeRateController.getCurrent);
exchangeRateRouter.get(
  '/',
  authorize('ADMIN', 'CAJERO'),
  validate({ query: listExchangeRatesQuerySchema }),
  exchangeRateController.listHistory,
);
exchangeRateRouter.post(
  '/',
  authorize('ADMIN'),
  validate({ body: createExchangeRateSchema }),
  exchangeRateController.create,
);
exchangeRateRouter.post('/sync', authorize('ADMIN'), exchangeRateController.sync);
