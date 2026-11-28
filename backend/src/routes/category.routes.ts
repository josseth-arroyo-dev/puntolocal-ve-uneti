import { Router } from 'express';
import { categoryController } from '../controllers/category.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { createCategorySchema } from '../schemas/category.schema';

export const categoryRouter = Router();

categoryRouter.use(authenticate);

categoryRouter.get('/', authorize('ADMIN', 'CAJERO'), categoryController.list);
categoryRouter.post(
  '/',
  authorize('ADMIN'),
  validate({ body: createCategorySchema }),
  categoryController.create,
);
