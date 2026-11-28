import { NextFunction, Request, Response } from 'express';
import { LoginInput } from '../schemas/auth.schema';
import { authService } from '../services/auth.service';
import { sendSuccess } from '../utils/response';

export const authController = {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as LoginInput;
      const result = await authService.login(body.username, body.password);
      sendSuccess(res, result, 'Inicio de sesión exitoso', 200);
    } catch (err) {
      next(err);
    }
  },

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      sendSuccess(res, { user: req.user }, 'Perfil de usuario autenticado', 200);
    } catch (err) {
      next(err);
    }
  },
};
