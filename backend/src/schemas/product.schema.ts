import { z } from 'zod';

const optionalPositivePrice = z
  .union([z.null(), z.undefined(), z.coerce.number()])
  .transform((val) => (val === undefined ? null : val));

function validatePricingFields(
  data: { tipo_precio: 'BCV' | 'FIJO_BS'; precio_usd: number | null; precio_fijo_bs: number | null },
  ctx: z.RefinementCtx,
): void {
  if (data.tipo_precio === 'BCV') {
    if (data.precio_usd === null || !Number.isFinite(data.precio_usd) || data.precio_usd <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['precio_usd'],
        message: 'precio_usd es obligatorio y debe ser mayor a 0 cuando tipo_precio es BCV',
      });
    }
  } else if (data.tipo_precio === 'FIJO_BS') {
    if (
      data.precio_fijo_bs === null ||
      !Number.isFinite(data.precio_fijo_bs) ||
      data.precio_fijo_bs <= 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['precio_fijo_bs'],
        message: 'precio_fijo_bs es obligatorio y debe ser mayor a 0 cuando tipo_precio es FIJO_BS',
      });
    }
  }
}

export const listProductsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category_id: z.coerce.number().int().positive().optional(),
  tipo_precio: z.enum(['BCV', 'FIJO_BS']).optional(),
  include_inactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const createProductSchema = z
  .object({
    sku: z.string().trim().min(2, 'El SKU debe tener al menos 2 caracteres').max(50),
    nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(160),
    descripcion: z
      .string()
      .trim()
      .max(255)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    category_id: z.coerce.number().int().positive('Debe seleccionar una categoría válida'),
    tipo_precio: z.enum(['BCV', 'FIJO_BS']).default('BCV'),
    precio_usd: optionalPositivePrice,
    precio_fijo_bs: optionalPositivePrice,
    costo_usd: z.coerce.number().min(0, 'El costo no puede ser negativo').optional().default(0),
    stock_actual: z.coerce
      .number()
      .int('El stock inicial debe ser un entero')
      .min(0, 'El stock inicial no puede ser negativo')
      .optional()
      .default(0),
    stock_minimo: z.coerce
      .number()
      .int('El stock mínimo debe ser un entero')
      .min(0, 'El stock mínimo no puede ser negativo')
      .optional()
      .default(5),
  })
  .superRefine(validatePricingFields);

export const updateProductSchema = z
  .object({
    sku: z.string().trim().min(2, 'El SKU debe tener al menos 2 caracteres').max(50),
    nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(160),
    descripcion: z
      .string()
      .trim()
      .max(255)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    category_id: z.coerce.number().int().positive('Debe seleccionar una categoría válida'),
    tipo_precio: z.enum(['BCV', 'FIJO_BS']),
    precio_usd: optionalPositivePrice,
    precio_fijo_bs: optionalPositivePrice,
    costo_usd: z.coerce.number().min(0, 'El costo no puede ser negativo').optional().default(0),
    stock_minimo: z.coerce
      .number()
      .int('El stock mínimo debe ser un entero')
      .min(0, 'El stock mínimo no puede ser negativo'),
  })
  .superRefine(validatePricingFields);

export const updateProductStatusSchema = z.object({
  activo: z.boolean({ required_error: 'El campo activo debe ser booleano (true/false)' }),
});

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
