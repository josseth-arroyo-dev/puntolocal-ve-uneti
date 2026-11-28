import { AppError } from '../middlewares/errorHandler';
import { categoryRepository } from '../repositories/category.repository';
import { CreateCategoryInput } from '../schemas/category.schema';
import { CategoryRecord } from '../types/domain';

function isDuplicateError(err: unknown): boolean {
  const mysqlErr = err as { errno?: number; code?: string };
  return mysqlErr?.errno === 1062 || mysqlErr?.code === 'ER_DUP_ENTRY';
}

export const categoryService = {
  async listActiveCategories(): Promise<CategoryRecord[]> {
    return categoryRepository.findAllActive();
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
};
