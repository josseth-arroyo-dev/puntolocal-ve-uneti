import { z } from 'zod';

export const createCategorySchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre de la categoría debe tener al menos 2 caracteres').max(80),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
