import { Router } from 'express';
import { categoryController } from '../controllers/category.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
} from '../schemas/category.schema';
import { idParamSchema } from '../schemas/user.schema';

export const categoryRouter = Router();

categoryRouter.use(authenticate);

categoryRouter.get(
  '/',
  authorize('ADMIN', 'CAJERO'),
  validate({ query: listCategoriesQuerySchema }),
  categoryController.list,
);
categoryRouter.post(
  '/',
  authorize('ADMIN'),
  validate({ body: createCategorySchema }),
  categoryController.create,
);
categoryRouter.put(
  '/:id',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categoryController.update,
);
categoryRouter.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updateCategoryStatusSchema }),
  categoryController.updateStatus,
);
