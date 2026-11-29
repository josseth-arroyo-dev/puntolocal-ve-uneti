import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createUserSchema,
  idParamSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from '../schemas/user.schema';

export const userRouter = Router();

userRouter.use(authenticate, authorize('ADMIN'));

userRouter.get('/', userController.list);
userRouter.post('/', validate({ body: createUserSchema }), userController.create);
userRouter.put(
  '/:id',
  validate({ params: idParamSchema, body: updateUserSchema }),
  userController.update,
);
userRouter.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateUserStatusSchema }),
  userController.updateStatus,
);
