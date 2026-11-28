import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createInventoryMovementSchema = z
  .object({
    product_id: z.coerce.number().int().positive('Debe seleccionar un producto válido'),
    tipo: z.enum(['ENTRADA', 'AJUSTE'], {
      errorMap: () => ({ message: 'El tipo de movimiento manual debe ser ENTRADA o AJUSTE' }),
    }),
    cantidad: z.coerce
      .number()
      .int('La cantidad debe ser un número entero')
      .refine((v) => v !== 0, 'La cantidad no puede ser 0'),
    motivo: z
      .string()
      .trim()
      .min(3, 'El motivo debe tener al menos 3 caracteres')
      .max(255, 'El motivo no puede exceder 255 caracteres'),
  })
  .superRefine((data, ctx) => {
    if (data.tipo === 'ENTRADA' && data.cantidad <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cantidad'],
        message: 'Para un movimiento de ENTRADA la cantidad debe ser mayor a 0',
      });
    }
  });

export const listInventoryMovementsQuerySchema = z.object({
  product_id: z.coerce.number().int().positive().optional(),
  tipo: z.enum(['ENTRADA', 'SALIDA_VENTA', 'AJUSTE', 'ANULACION_VENTA']).optional(),
  fecha_inicio: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  fecha_fin: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  limit: z.coerce.number().int().min(1).max(500).optional().default(100),
});

export type CreateInventoryMovementInput = z.infer<typeof createInventoryMovementSchema>;
export type ListInventoryMovementsQuery = z.infer<typeof listInventoryMovementsQuerySchema>;
