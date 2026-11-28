import { NextFunction, Request, Response } from 'express';
import { CreateCategoryInput } from '../schemas/category.schema';
import { categoryService } from '../services/category.service';
import { sendSuccess } from '../utils/response';

export const categoryController = {
  async list(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await categoryService.listActiveCategories();
      sendSuccess(res, categories, 'Listado de categorías activas', 200);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateCategoryInput;
      const category = await categoryService.createCategory(body);
      sendSuccess(res, category, 'Categoría creada correctamente', 201);
    } catch (err) {
      next(err);
    }
  },
};
