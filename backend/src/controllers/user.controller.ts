import { NextFunction, Request, Response } from 'express';
import { CreateUserInput, UpdateUserStatusInput } from '../schemas/user.schema';
import { userService } from '../services/user.service';
import { sendSuccess } from '../utils/response';

export const userController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const users = await userService.listUsers();
      sendSuccess(res, users, 'Listado de usuarios', 200);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateUserInput;
      const user = await userService.createUser(body);
      sendSuccess(res, user, 'Usuario creado correctamente', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = Number(req.params.id);
      const body = req.body as UpdateUserStatusInput;
      const actingAdminId = req.user!.id;
      const updated = await userService.updateUserStatus(targetId, body.activo, actingAdminId);
      sendSuccess(res, updated, 'Estado del usuario actualizado', 200);
    } catch (err) {
      next(err);
    }
  },
};
