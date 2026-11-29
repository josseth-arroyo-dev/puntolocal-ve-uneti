import { z } from 'zod';

export const createCategorySchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre de la categoría debe tener al menos 2 caracteres')
    .max(80),
});

export const updateCategorySchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre de la categoría debe tener al menos 2 caracteres')
    .max(80),
});

export const updateCategoryStatusSchema = z.object({
  activo: z.boolean({ required_error: 'El campo activo debe ser booleano (true/false)' }),
});

export const listCategoriesQuerySchema = z.object({
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  include_inactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type UpdateCategoryStatusInput = z.infer<typeof updateCategoryStatusSchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
