import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const dailySummaryQuerySchema = z.object({
  fecha: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  fecha_inicio: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  fecha_fin: z.string().regex(isoDateRegex, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  user_id: z.coerce.number().int().positive().optional(),
});

export type DailySummaryQuery = z.infer<typeof dailySummaryQuerySchema>;
