import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createExchangeRateSchema = z.object({
  tasa_bs_por_usd: z.coerce
    .number({ invalid_type_error: 'La tasa BCV debe ser un número válido' })
    .positive('La tasa BCV debe ser mayor a 0')
    .max(99999999, 'La tasa BCV excede el límite permitido'),
  fuente: z.string().trim().min(2).max(60).optional().default('BCV_MANUAL'),
  fecha_referencia: z
    .string()
    .regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)')
    .optional(),
});

export const listExchangeRatesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export type CreateExchangeRateInput = z.infer<typeof createExchangeRateSchema>;
