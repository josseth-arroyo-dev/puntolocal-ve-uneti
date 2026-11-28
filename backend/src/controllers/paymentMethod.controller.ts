import { NextFunction, Request, Response } from 'express';
import { paymentMethodService } from '../services/paymentMethod.service';
import { sendSuccess } from '../utils/response';

export const paymentMethodController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const methods = await paymentMethodService.listActiveMethods();
      sendSuccess(res, methods, 'Métodos de pago activos', 200);
    } catch (err) {
      next(err);
    }
  },
};
