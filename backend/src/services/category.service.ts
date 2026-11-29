import { AppError } from '../middlewares/errorHandler';
import { categoryRepository } from '../repositories/category.repository';
import { CreateCategoryInput, UpdateCategoryInput } from '../schemas/category.schema';
import { CategoryRecord } from '../types/domain';

function isDuplicateError(err: unknown): boolean {
  const mysqlErr = err as { errno?: number; code?: string };
  return mysqlErr?.errno === 1062 || mysqlErr?.code === 'ER_DUP_ENTRY';
}

export const categoryService = {
  async listCategories(includeInactive = false): Promise<CategoryRecord[]> {
    return categoryRepository.findAll(includeInactive);
  },

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    try {
      return await categoryRepository.create(input.nombre);
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'CATEGORIA_DUPLICADA', 'Ya existe una categoría con ese nombre');
      }
      throw err;
    }
  },

  async updateCategory(id: number, input: UpdateCategoryInput): Promise<CategoryRecord> {
    try {
      const updated = await categoryRepository.update(id, input.nombre);
      if (!updated) {
        throw new AppError(404, 'CATEGORIA_NO_ENCONTRADA', 'La categoría solicitada no existe');
      }
      return updated;
    } catch (err) {
      if (isDuplicateError(err)) {
        throw new AppError(409, 'CATEGORIA_DUPLICADA', 'Ya existe otra categoría con ese nombre');
      }
      throw err;
    }
  },

  async updateCategoryStatus(id: number, activo: boolean): Promise<CategoryRecord> {
    const updated = await categoryRepository.updateStatus(id, activo);
    if (!updated) {
      throw new AppError(404, 'CATEGORIA_NO_ENCONTRADA', 'La categoría solicitada no existe');
    }
    return updated;
  },
};
