import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { AppError } from '../middlewares/errorHandler';
import { InventoryMovementRecord, InventoryMovementType } from '../types/domain';

interface ProductLockRow extends RowDataPacket {
  id: number;
  sku: string;
  nombre: string;
  stock_actual: number;
  activo: number;
}

interface MovementRow extends RowDataPacket {
  id: number;
  product_id: number;
  producto_sku?: string;
  producto_nombre?: string;
  user_id: number;
  usuario_nombre?: string;
  usuario_username?: string;
  tipo: InventoryMovementType;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  referencia_id: number | null;
  motivo: string;
  created_at: Date;
}

export interface MovementFilters {
  productId?: number;
  tipo?: InventoryMovementType;
  fechaInicio?: string;
  fechaFin?: string;
  limit: number;
}

function mapMovement(row: MovementRow): InventoryMovementRecord {
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    ...(row.producto_sku ? { producto_sku: row.producto_sku } : {}),
    ...(row.producto_nombre ? { producto_nombre: row.producto_nombre } : {}),
    user_id: Number(row.user_id),
    ...(row.usuario_nombre ? { usuario_nombre: row.usuario_nombre } : {}),
    ...(row.usuario_username ? { usuario_username: row.usuario_username } : {}),
    tipo: row.tipo,
    cantidad: Number(row.cantidad),
    stock_anterior: Number(row.stock_anterior),
    stock_nuevo: Number(row.stock_nuevo),
    referencia_id: row.referencia_id === null ? null : Number(row.referencia_id),
    motivo: row.motivo,
    created_at: row.created_at,
  };
}

export const inventoryRepository = {
  async createMovementTransactional(params: {
    productId: number;
    userId: number;
    tipo: 'ENTRADA' | 'AJUSTE';
    cantidad: number;
    motivo: string;
  }): Promise<InventoryMovementRecord> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [productRows] = await conn.execute<ProductLockRow[]>(
        `SELECT id, sku, nombre, stock_actual, activo
         FROM products
         WHERE id = ?
         FOR UPDATE`,
        [params.productId],
      );

      if (productRows.length === 0) {
        throw new AppError(404, 'PRODUCTO_NO_ENCONTRADO', 'El producto especificado no existe');
      }

      const product = productRows[0];
      const stockAnterior = Number(product.stock_actual);
      const stockNuevo = stockAnterior + params.cantidad;

      if (stockNuevo < 0) {
        throw new AppError(
          400,
          'STOCK_RESULTANTE_NEGATIVO',
          `El ajuste dejaría el inventario de "${product.nombre}" en negativo (actual: ${stockAnterior}, ajuste: ${params.cantidad})`,
        );
      }

      await conn.execute('UPDATE products SET stock_actual = ? WHERE id = ?', [
        stockNuevo,
        params.productId,
      ]);

      const [insertRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO inventory_movements (
          product_id, user_id, tipo, cantidad, stock_anterior, stock_nuevo, referencia_id, motivo
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
        [
          params.productId,
          params.userId,
          params.tipo,
          params.cantidad,
          stockAnterior,
          stockNuevo,
          params.motivo,
        ],
      );

      const [createdRows] = await conn.execute<MovementRow[]>(
        `SELECT im.id, im.product_id, p.sku AS producto_sku, p.nombre AS producto_nombre,
                im.user_id, u.nombre AS usuario_nombre, u.username AS usuario_username,
                im.tipo, im.cantidad, im.stock_anterior, im.stock_nuevo,
                im.referencia_id, im.motivo, im.created_at
         FROM inventory_movements im
         INNER JOIN products p ON p.id = im.product_id
         INNER JOIN users u ON u.id = im.user_id
         WHERE im.id = ?
         LIMIT 1`,
        [insertRes.insertId],
      );

      await conn.commit();
      return mapMovement(createdRows[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async findMovements(filters: MovementFilters): Promise<InventoryMovementRecord[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (filters.productId) {
      conditions.push('im.product_id = ?');
      params.push(filters.productId);
    }

    if (filters.tipo) {
      conditions.push('im.tipo = ?');
      params.push(filters.tipo);
    }

    if (filters.fechaInicio) {
      conditions.push('im.created_at >= ?');
      params.push(`${filters.fechaInicio} 00:00:00`);
    }

    if (filters.fechaFin) {
      conditions.push('im.created_at <= ?');
      params.push(`${filters.fechaFin} 23:59:59`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(filters.limit)));

    const [rows] = await pool.query<MovementRow[]>(
      `SELECT im.id, im.product_id, p.sku AS producto_sku, p.nombre AS producto_nombre,
              im.user_id, u.nombre AS usuario_nombre, u.username AS usuario_username,
              im.tipo, im.cantidad, im.stock_anterior, im.stock_nuevo,
              im.referencia_id, im.motivo, im.created_at
       FROM inventory_movements im
       INNER JOIN products p ON p.id = im.product_id
       INNER JOIN users u ON u.id = im.user_id
       ${whereClause}
       ORDER BY im.created_at DESC, im.id DESC
       LIMIT ?`,
      [...params, safeLimit],
    );

    return rows.map(mapMovement);
  },
};
