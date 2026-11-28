import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { CurrencyCode, PaymentMethodSummary } from '../types/domain';
import { round2 } from '../utils/pricing';

interface SummaryTotalsRow extends RowDataPacket {
  cantidad_ventas: number;
  total_bs: number;
  total_usd: number;
  total_vuelto_bs: number;
}

interface CancelledCountRow extends RowDataPacket {
  cantidad_anuladas: number;
}

interface PaymentMethodSummaryRow extends RowDataPacket {
  payment_method_id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  cantidad_pagos: number;
  total_original: number;
  total_equivalente_bs: number;
}

export const reportRepository = {
  async getDailySummaryAggregates(params: {
    fechaInicio: string;
    fechaFin: string;
    userId?: number;
  }): Promise<{
    cantidadVentas: number;
    cantidadAnuladas: number;
    totalBs: number;
    totalUsd: number;
    totalVueltoBs: number;
    porMetodoPago: PaymentMethodSummary[];
  }> {
    const startTs = `${params.fechaInicio} 00:00:00`;
    const endTs = `${params.fechaFin} 23:59:59`;

    const baseConditions = ['s.created_at >= ?', 's.created_at <= ?'];
    const baseParams: Array<string | number> = [startTs, endTs];

    if (params.userId) {
      baseConditions.push('s.user_id = ?');
      baseParams.push(params.userId);
    }

    const baseWhere = baseConditions.join(' AND ');

    const [totalsRows] = await pool.execute<SummaryTotalsRow[]>(
      `SELECT COUNT(*) AS cantidad_ventas,
              COALESCE(SUM(s.total_bs), 0) AS total_bs,
              COALESCE(SUM(s.total_usd), 0) AS total_usd,
              COALESCE(SUM(s.vuelto_bs), 0) AS total_vuelto_bs
       FROM sales s
       WHERE s.estado = 'COMPLETADA' AND ${baseWhere}`,
      baseParams,
    );

    const [cancelledRows] = await pool.execute<CancelledCountRow[]>(
      `SELECT COUNT(*) AS cantidad_anuladas
       FROM sales s
       WHERE s.estado = 'ANULADA' AND ${baseWhere}`,
      baseParams,
    );

    const [methodRows] = await pool.execute<PaymentMethodSummaryRow[]>(
      `SELECT pm.id AS payment_method_id,
              pm.codigo,
              pm.nombre,
              pm.moneda,
              COUNT(sp.id) AS cantidad_pagos,
              COALESCE(SUM(sp.monto_original), 0) AS total_original,
              COALESCE(SUM(sp.monto_equivalente_bs), 0) AS total_equivalente_bs
       FROM sale_payments sp
       INNER JOIN sales s ON s.id = sp.sale_id
       INNER JOIN payment_methods pm ON pm.id = sp.payment_method_id
       WHERE s.estado = 'COMPLETADA' AND ${baseWhere}
       GROUP BY pm.id, pm.codigo, pm.nombre, pm.moneda
       ORDER BY pm.id ASC`,
      baseParams,
    );

    const totals = totalsRows[0];
    const cancelled = cancelledRows[0];

    return {
      cantidadVentas: Number(totals?.cantidad_ventas ?? 0),
      cantidadAnuladas: Number(cancelled?.cantidad_anuladas ?? 0),
      totalBs: round2(Number(totals?.total_bs ?? 0)),
      totalUsd: round2(Number(totals?.total_usd ?? 0)),
      totalVueltoBs: round2(Number(totals?.total_vuelto_bs ?? 0)),
      porMetodoPago: methodRows.map((row) => ({
        payment_method_id: Number(row.payment_method_id),
        codigo: row.codigo,
        nombre: row.nombre,
        moneda: row.moneda,
        cantidad_pagos: Number(row.cantidad_pagos),
        total_original: round2(Number(row.total_original)),
        total_equivalente_bs: round2(Number(row.total_equivalente_bs)),
      })),
    };
  },
};
