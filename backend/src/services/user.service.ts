import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { userRepository } from '../repositories/user.repository';
import { CreateUserInput, UpdateUserInput } from '../schemas/user.schema';
import { UserPublic } from '../types/domain';

function isDuplicateError(err: unknown): boolean {
  const mysqlErr = err as { errno?: number; code?: string };
  return mysqlErr?.errno === 1062 || mysqlErr?.code === 'ER_DUP_ENTRY';
}

export const userService = {
  async listUsers(): Promise<UserPublic[]> {
    return userRepository.findAll();
  },

  async createUser(input: CreateUserInput): Promise<UserPublic> {
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    try {
      return await userRepository.create({
        nombre: input.nombre,
        username: input.username,
        passwordHash,
        rol: input.rol,
      });
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'USERNAME_DUPLICADO', 'El nombre de usuario ya está registrado');
      }
      throw err;
    }
  },

  async updateUser(
    targetUserId: number,
    input: UpdateUserInput,
    actingAdminId: number,
  ): Promise<UserPublic> {
    if (targetUserId === actingAdminId && input.rol !== 'ADMIN') {
      throw new AppError(
        400,
        'SELF_ROLE_DOWNGRADE_FORBIDDEN',
        'No puedes cambiar tu propio rol de administrador',
      );
    }

    const passwordHash = input.password
      ? await bcrypt.hash(input.password, env.BCRYPT_ROUNDS)
      : undefined;

    try {
      const updated = await userRepository.update(targetUserId, {
        nombre: input.nombre,
        username: input.username,
        rol: input.rol,
        passwordHash,
      });

      if (!updated) {
        throw new AppError(404, 'USUARIO_NO_ENCONTRADO', 'El usuario solicitado no existe');
      }
      return updated;
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'USERNAME_DUPLICADO', 'El nombre de usuario ya está registrado');
      }
      throw err;
    }
  },

  async updateUserStatus(
    targetUserId: number,
    activo: boolean,
    actingAdminId: number,
  ): Promise<UserPublic> {
    if (targetUserId === actingAdminId && !activo) {
      throw new AppError(
        400,
        'SELF_DEACTIVATION_FORBIDDEN',
        'No puedes desactivar tu propia cuenta de administrador',
      );
    }

    const updated = await userRepository.updateStatus(targetUserId, activo);
    if (!updated) {
      throw new AppError(404, 'USUARIO_NO_ENCONTRADO', 'El usuario solicitado no existe');
    }
    return updated;
  },
};
