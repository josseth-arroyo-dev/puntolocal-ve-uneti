import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { UserRole } from '../types/domain';
import { AppError } from './errorHandler';

interface JwtPayload {
  sub: number;
  username: string;
  rol: UserRole;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError(401, 'UNAUTHORIZED', 'Token de autenticación requerido'));
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      next(new AppError(401, 'UNAUTHORIZED', 'Token de autenticación vacío'));
      return;
    }

    let decoded: JwtPayload;
    try {
      const raw = jwt.verify(token, env.JWT_SECRET);
      if (typeof raw === 'string' || !raw || typeof raw.sub === 'undefined') {
        next(new AppError(401, 'TOKEN_INVALIDO', 'Token JWT inválido'));
        return;
      }
      decoded = {
        sub: Number(raw.sub),
        username: String(raw.username ?? ''),
        rol: raw.rol as UserRole,
      };
    } catch {
      next(new AppError(401, 'TOKEN_INVALIDO', 'Token JWT inválido o expirado'));
      return;
    }

    const user = await userRepository.findById(decoded.sub);
    if (!user || user.activo !== 1) {
      next(new AppError(401, 'USUARIO_INACTIVO', 'Usuario inactivo o no autorizado'));
      return;
    }

    req.user = {
      id: user.id,
      nombre: user.nombre,
      username: user.username,
      rol: user.rol,
      activo: true,
    };

    next();
  } catch (err) {
    next(err);
  }
}
