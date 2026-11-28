import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../types/domain';
import { AppError } from './errorHandler';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Autenticación requerida'));
      return;
    }

    if (!allowedRoles.includes(req.user.rol)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'No tienes permisos suficientes para realizar esta operación',
        ),
      );
      return;
    }

    next();
  };
}
