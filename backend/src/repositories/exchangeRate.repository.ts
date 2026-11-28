import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { ExchangeRateRecord } from '../types/domain';

interface ExchangeRateRow extends RowDataPacket {
  id: number;
  tasa_bs_por_usd: number;
  fuente: string;
  vigente: number;
  user_id: number;
  usuario_nombre?: string;
  usuario_username?: string;
  created_at: Date;
}

function mapExchangeRate(row: ExchangeRateRow): ExchangeRateRecord {
  return {
    id: Number(row.id),
    tasa_bs_por_usd: Number(row.tasa_bs_por_usd),
    fuente: row.fuente,
    vigente: Number(row.vigente) === 1,
    user_id: Number(row.user_id),
    ...(row.usuario_nombre ? { usuario_nombre: row.usuario_nombre } : {}),
    ...(row.usuario_username ? { usuario_username: row.usuario_username } : {}),
    created_at: row.created_at,
  };
}

export const exchangeRateRepository = {
  async findCurrent(): Promise<ExchangeRateRecord | null> {
    const [rows] = await pool.execute<ExchangeRateRow[]>(
      `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.vigente, er.user_id,
              u.nombre AS usuario_nombre, u.username AS usuario_username, er.created_at
       FROM exchange_rates er
       INNER JOIN users u ON u.id = er.user_id
       WHERE er.vigente = 1
       ORDER BY er.id DESC
       LIMIT 1`,
    );
    return rows.length > 0 ? mapExchangeRate(rows[0]) : null;
  },

  async findHistory(limit: number): Promise<ExchangeRateRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(limit)));
    const [rows] = await pool.query<ExchangeRateRow[]>(
      `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.vigente, er.user_id,
              u.nombre AS usuario_nombre, u.username AS usuario_username, er.created_at
       FROM exchange_rates er
       INNER JOIN users u ON u.id = er.user_id
       ORDER BY er.id DESC
       LIMIT ?`,
      [safeLimit],
    );
    return rows.map(mapExchangeRate);
  },

  async createAndSetCurrent(params: {
    tasaBsPorUsd: number;
    fuente: string;
    userId: number;
  }): Promise<ExchangeRateRecord> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.execute('UPDATE exchange_rates SET vigente = 0 WHERE vigente = 1');

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO exchange_rates (tasa_bs_por_usd, fuente, vigente, user_id)
         VALUES (?, ?, 1, ?)`,
        [params.tasaBsPorUsd, params.fuente, params.userId],
      );

      const [rows] = await conn.execute<ExchangeRateRow[]>(
        `SELECT er.id, er.tasa_bs_por_usd, er.fuente, er.vigente, er.user_id,
                u.nombre AS usuario_nombre, u.username AS usuario_username, er.created_at
         FROM exchange_rates er
         INNER JOIN users u ON u.id = er.user_id
         WHERE er.id = ?
         LIMIT 1`,
        [result.insertId],
      );

      await conn.commit();
      return mapExchangeRate(rows[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
};
