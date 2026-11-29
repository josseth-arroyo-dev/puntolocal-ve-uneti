import { Router } from 'express';
import { productController } from '../controllers/product.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { uploadProductImageMiddleware } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
  updateProductStatusSchema,
} from '../schemas/product.schema';
import { idParamSchema } from '../schemas/user.schema';

export const productRouter = Router();

productRouter.use(authenticate);

productRouter.get(
  '/',
  authorize('ADMIN', 'CAJERO'),
  validate({ query: listProductsQuerySchema }),
  productController.list,
);
// /alerts debe declararse antes de /:id
productRouter.get('/alerts', authorize('ADMIN', 'CAJERO'), productController.alerts);

productRouter.post(
  '/',
  authorize('ADMIN'),
  validate({ body: createProductSchema }),
  productController.create,
);
productRouter.put(
  '/:id',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updateProductSchema }),
  productController.update,
);
productRouter.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate({ params: idParamSchema, body: updateProductStatusSchema }),
  productController.updateStatus,
);
productRouter.post(
  '/:id/image',
  authorize('ADMIN'),
  validate({ params: idParamSchema }),
  uploadProductImageMiddleware,
  productController.uploadImage,
);
productRouter.delete(
  '/:id/image',
  authorize('ADMIN'),
  validate({ params: idParamSchema }),
  productController.deleteImage,
);
