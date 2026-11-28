import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { CurrencyCode, PaymentMethodRecord } from '../types/domain';

interface PaymentMethodRow extends RowDataPacket {
  id: number;
  codigo: string;
  nombre: string;
  moneda: CurrencyCode;
  requiere_referencia: number;
  activo: number;
}

export const paymentMethodRepository = {
  async findAllActive(): Promise<PaymentMethodRecord[]> {
    const [rows] = await pool.execute<PaymentMethodRow[]>(
      `SELECT id, codigo, nombre, moneda, requiere_referencia, activo
       FROM payment_methods
       WHERE activo = 1
       ORDER BY id ASC`,
    );
    return rows.map((row) => ({
      id: Number(row.id),
      codigo: row.codigo,
      nombre: row.nombre,
      moneda: row.moneda,
      requiere_referencia: Number(row.requiere_referencia) === 1,
      activo: Number(row.activo) === 1,
    }));
  },
};
