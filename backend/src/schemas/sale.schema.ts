import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const saleItemInputSchema = z.object({
  product_id: z.coerce.number().int().positive('product_id debe ser un entero positivo'),
  cantidad: z.coerce.number().int().positive('La cantidad debe ser un entero mayor a 0'),
});

const salePaymentInputSchema = z.object({
  payment_method_id: z.coerce.number().int().positive('payment_method_id debe ser un entero positivo'),
  moneda: z.enum(['VES', 'USD'], {
    errorMap: () => ({ message: 'La moneda del pago debe ser VES o USD' }),
  }),
  monto_original: z.coerce
    .number({ invalid_type_error: 'El monto del pago debe ser numérico' })
    .positive('El monto del pago debe ser mayor a 0'),
  referencia: z
    .string()
    .trim()
    .max(80, 'La referencia no puede exceder 80 caracteres')
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const createSaleSchema = z.object({
  cliente_nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del cliente no puede estar vacío')
    .max(120)
    .optional()
    .default('Consumidor Final'),
  cliente_documento: z
    .string()
    .trim()
    .max(30)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  items: z.array(saleItemInputSchema).min(1, 'La venta debe incluir al menos un producto'),
  pagos: z.array(salePaymentInputSchema).min(1, 'La venta debe incluir al menos un método de pago'),
});

export const listSalesQuerySchema = z.object({
  fecha_inicio: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  fecha_fin: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  estado: z.enum(['COMPLETADA', 'ANULADA']).optional(),
  user_id: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(100),
});

export const cancelSaleSchema = z.object({
  motivo_anulacion: z
    .string()
    .trim()
    .min(5, 'El motivo de anulación es obligatorio (mínimo 5 caracteres)')
    .max(255, 'El motivo de anulación no puede exceder 255 caracteres'),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
export type CancelSaleInput = z.infer<typeof cancelSaleSchema>;
