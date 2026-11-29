import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { ExchangeRateRecord, ExchangeRateSource } from '../types/domain';
import { getCaracasDateString, normalizeSqlDate } from '../utils/caracasTime';

interface ExchangeRateRow extends RowDataPacket {
  id: number;
  tasa_bs_por_usd: number;
  fuente: string;
  fecha_referencia: Date | string | null;
  vigente: number;
  user_id: number | null;
  usuario_nombre: string | null;
  usuario_username: string | null;
  created_at: Date;
}

export function mapExchangeRateRow(
  row: ExchangeRateRow,
  referenceTodayVe?: string,
): ExchangeRateRecord {
  const fuente: ExchangeRateSource = row.fuente === 'BCV_API' ? 'BCV_API' : 'BCV_MANUAL';
  const origenTipo = fuente === 'BCV_API' ? 'EXTERNA' : 'MANUAL';
  const fechaHoyVe = referenceTodayVe ?? getCaracasDateString();
  const fechaReferencia =
    normalizeSqlDate(row.fecha_referencia) ?? getCaracasDateString(new Date(row.created_at));
  const estaDesactualizada = fechaReferencia < fechaHoyVe;

  return {
    id: Number(row.id),
    tasa_bs_por_usd: Number(row.tasa_bs_por_usd),
    fuente,
    origen_tipo: origenTipo,
    fecha_referencia: fechaReferencia,
    fecha_hoy_ve: fechaHoyVe,
    esta_desactualizada: estaDesactualizada,
    vigente: Number(row.vigente) === 1,
    user_id: row.user_id === null ? null : Number(row.user_id),
    usuario_nombre: row.usuario_nombre ?? null,
    usuario_username: row.usuario_username ?? null,
    created_at: row.created_at,
  };
}

export const exchangeRateRepository = {
  async findCurrent(referenceTodayVe?: string): Promise<ExchangeRateRecord | null> {
    const [rows] = await pool.execute<ExchangeRateRow[]>(
      `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.fecha_referencia,
              er.vigente, er.user_id,
              u.nombre AS usuario_nombre, u.username AS usuario_username,
              er.created_at
       FROM exchange_rates er
       LEFT JOIN users u ON u.id = er.user_id
       WHERE er.vigente = 1
       ORDER BY er.id DESC
       LIMIT 1`,
    );
    return rows.length > 0 ? mapExchangeRateRow(rows[0], referenceTodayVe) : null;
  },

  async findHistory(limit: number, referenceTodayVe?: string): Promise<ExchangeRateRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit)));
    const [rows] = await pool.query<ExchangeRateRow[]>(
      `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.fecha_referencia,
              er.vigente, er.user_id,
              u.nombre AS usuario_nombre, u.username AS usuario_username,
              er.created_at
       FROM exchange_rates er
       LEFT JOIN users u ON u.id = er.user_id
       ORDER BY er.id DESC
       LIMIT ?`,
      [safeLimit],
    );
    return rows.map((row) => mapExchangeRateRow(row, referenceTodayVe));
  },

  async createAndSetCurrent(params: {
    tasaBsPorUsd: number;
    fuente: ExchangeRateSource;
    fechaReferencia: string;
    userId: number | null;
    referenceTodayVe?: string;
  }): Promise<ExchangeRateRecord> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.execute('UPDATE exchange_rates SET vigente = 0 WHERE vigente = 1');

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO exchange_rates (tasa_bs_por_usd, fuente, fecha_referencia, vigente, user_id)
         VALUES (?, ?, ?, 1, ?)`,
        [params.tasaBsPorUsd, params.fuente, params.fechaReferencia, params.userId],
      );

      const [rows] = await conn.execute<ExchangeRateRow[]>(
        `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.fecha_referencia,
                er.vigente, er.user_id,
                u.nombre AS usuario_nombre, u.username AS usuario_username,
                er.created_at
         FROM exchange_rates er
         LEFT JOIN users u ON u.id = er.user_id
         WHERE er.id = ?
         LIMIT 1`,
        [result.insertId],
      );

      await conn.commit();
      return mapExchangeRateRow(rows[0], params.referenceTodayVe);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
};
