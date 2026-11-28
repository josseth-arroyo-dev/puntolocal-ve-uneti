import { Router } from 'express';
import { paymentMethodController } from '../controllers/paymentMethod.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';

export const paymentMethodRouter = Router();

paymentMethodRouter.get('/', authenticate, authorize('ADMIN', 'CAJERO'), paymentMethodController.list);
