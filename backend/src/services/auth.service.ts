import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { userRepository } from '../repositories/user.repository';
import { AuthUser } from '../types/domain';

export interface LoginResult {
  token: string;
  user: AuthUser;
}

export const authService = {
  async login(username: string, password: string): Promise<LoginResult> {
    const user = await userRepository.findByUsername(username);
    if (!user) {
      throw new AppError(401, 'CREDENCIALES_INVALIDAS', 'Usuario o contraseña incorrectos');
    }

    if (user.activo !== 1) {
      throw new AppError(401, 'USUARIO_INACTIVO', 'La cuenta de usuario se encuentra inactiva');
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new AppError(401, 'CREDENCIALES_INVALIDAS', 'Usuario o contraseña incorrectos');
    }

    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
        rol: user.rol,
      },
      env.JWT_SECRET,
      {
        expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      },
    );

    return {
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        username: user.username,
        rol: user.rol,
        activo: true,
      },
    };
  },
};
