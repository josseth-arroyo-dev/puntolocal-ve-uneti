import { Router } from 'express';
import { reportController } from '../controllers/report.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { dailySummaryQuerySchema } from '../schemas/report.schema';

export const reportRouter = Router();

reportRouter.use(authenticate);

reportRouter.get(
  '/daily-summary',
  authorize('ADMIN', 'CAJERO'),
  validate({ query: dailySummaryQuerySchema }),
  reportController.dailySummary,
);
reportRouter.get('/inventory', authorize('ADMIN'), reportController.inventory);
