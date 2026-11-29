import { NextFunction, Request, Response } from 'express';
import {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
  UpdateCategoryStatusInput,
} from '../schemas/category.schema';
import { categoryService } from '../services/category.service';
import { sendSuccess } from '../utils/response';

export const categoryController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ListCategoriesQuery;
      const includeInactive = Boolean(query.includeInactive || query.include_inactive);
      const categories = await categoryService.listCategories(includeInactive);
      sendSuccess(res, categories, 'Listado de categorías', 200);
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

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const body = req.body as UpdateCategoryInput;
      const category = await categoryService.updateCategory(id, body);
      sendSuccess(res, category, 'Categoría actualizada correctamente', 200);
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const body = req.body as UpdateCategoryStatusInput;
      const category = await categoryService.updateCategoryStatus(id, body.activo);
      sendSuccess(res, category, 'Estado de categoría actualizado correctamente', 200);
    } catch (err) {
      next(err);
    }
  },
};
