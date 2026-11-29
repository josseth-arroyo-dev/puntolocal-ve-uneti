import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { PriceType, ProductRecord } from '../types/domain';

interface ProductRow extends RowDataPacket {
  id: number;
  sku: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  category_id: number;
  categoria_nombre?: string;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_actual: number;
  stock_minimo: number;
  activo: number;
  created_at: Date;
  updated_at: Date;
}

export interface ProductListFilters {
  search?: string;
  categoryId?: number;
  tipoPrecio?: PriceType;
  includeInactive?: boolean;
}

export interface CreateProductData {
  sku: string;
  nombre: string;
  descripcion: string | null;
  category_id: number;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_actual: number;
  stock_minimo: number;
}

export interface UpdateProductData {
  sku: string;
  nombre: string;
  descripcion: string | null;
  category_id: number;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
  costo_usd: number;
  stock_minimo: number;
}

function mapProduct(row: ProductRow): ProductRecord {
  return {
    id: Number(row.id),
    sku: row.sku,
    nombre: row.nombre,
    descripcion: row.descripcion,
    imagen_url: row.imagen_url ?? null,
    category_id: Number(row.category_id),
    ...(row.categoria_nombre ? { categoria_nombre: row.categoria_nombre } : {}),
    tipo_precio: row.tipo_precio,
    precio_usd: row.precio_usd === null ? null : Number(row.precio_usd),
    precio_fijo_bs: row.precio_fijo_bs === null ? null : Number(row.precio_fijo_bs),
    costo_usd: Number(row.costo_usd),
    stock_actual: Number(row.stock_actual),
    stock_minimo: Number(row.stock_minimo),
    activo: Number(row.activo) === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export const productRepository = {
  async findAll(filters: ProductListFilters): Promise<ProductRecord[]> {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (!filters.includeInactive) {
      conditions.push('p.activo = 1');
    }

    if (filters.categoryId) {
      conditions.push('p.category_id = ?');
      params.push(filters.categoryId);
    }

    if (filters.tipoPrecio) {
      conditions.push('p.tipo_precio = ?');
      params.push(filters.tipoPrecio);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const likeTerm = `%${filters.search.trim()}%`;
      conditions.push('(p.sku LIKE ? OR p.nombre LIKE ?)');
      params.push(likeTerm, likeTerm);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute<ProductRow[]>(
      `SELECT p.id, p.sku, p.nombre, p.descripcion, p.imagen_url, p.category_id,
              c.nombre AS categoria_nombre, p.tipo_precio, p.precio_usd,
              p.precio_fijo_bs, p.costo_usd, p.stock_actual, p.stock_minimo,
              p.activo, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY p.nombre ASC`,
      params,
    );

    return rows.map(mapProduct);
  },

  async findAlerts(): Promise<ProductRecord[]> {
    const [rows] = await pool.execute<ProductRow[]>(
      `SELECT p.id, p.sku, p.nombre, p.descripcion, p.imagen_url, p.category_id,
              c.nombre AS categoria_nombre, p.tipo_precio, p.precio_usd,
              p.precio_fijo_bs, p.costo_usd, p.stock_actual, p.stock_minimo,
              p.activo, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.activo = 1 AND p.stock_actual <= p.stock_minimo
       ORDER BY p.stock_actual ASC, p.nombre ASC`,
    );
    return rows.map(mapProduct);
  },

  async findById(id: number): Promise<ProductRecord | null> {
    const [rows] = await pool.execute<ProductRow[]>(
      `SELECT p.id, p.sku, p.nombre, p.descripcion, p.imagen_url, p.category_id,
              c.nombre AS categoria_nombre, p.tipo_precio, p.precio_usd,
              p.precio_fijo_bs, p.costo_usd, p.stock_actual, p.stock_minimo,
              p.activo, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapProduct(rows[0]) : null;
  },

  async createWithInitialStock(data: CreateProductData, userId: number): Promise<ProductRecord> {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO products (
          sku, nombre, descripcion, category_id, tipo_precio,
          precio_usd, precio_fijo_bs, costo_usd, stock_actual, stock_minimo, activo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          data.sku,
          data.nombre,
          data.descripcion,
          data.category_id,
          data.tipo_precio,
          data.precio_usd,
          data.precio_fijo_bs,
          data.costo_usd,
          data.stock_actual,
          data.stock_minimo,
        ],
      );

      const newProductId = result.insertId;

      if (data.stock_actual > 0) {
        await conn.execute(
          `INSERT INTO inventory_movements (
            product_id, user_id, tipo, cantidad, stock_anterior, stock_nuevo, referencia_id, motivo
          ) VALUES (?, ?, 'ENTRADA', ?, 0, ?, NULL, ?)`,
          [newProductId, userId, data.stock_actual, data.stock_actual, 'Stock inicial de creación'],
        );
      }

      const [rows] = await conn.execute<ProductRow[]>(
        `SELECT p.id, p.sku, p.nombre, p.descripcion, p.imagen_url, p.category_id,
                c.nombre AS categoria_nombre, p.tipo_precio, p.precio_usd,
                p.precio_fijo_bs, p.costo_usd, p.stock_actual, p.stock_minimo,
                p.activo, p.created_at, p.updated_at
         FROM products p
         INNER JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?
         LIMIT 1`,
        [newProductId],
      );

      await conn.commit();
      return mapProduct(rows[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async update(id: number, data: UpdateProductData): Promise<ProductRecord | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE products
       SET sku = ?, nombre = ?, descripcion = ?, category_id = ?,
           tipo_precio = ?, precio_usd = ?, precio_fijo_bs = ?,
           costo_usd = ?, stock_minimo = ?
       WHERE id = ?`,
      [
        data.sku,
        data.nombre,
        data.descripcion,
        data.category_id,
        data.tipo_precio,
        data.precio_usd,
        data.precio_fijo_bs,
        data.costo_usd,
        data.stock_minimo,
        id,
      ],
    );

    if (result.affectedRows === 0) {
      return null;
    }

    return this.findById(id);
  },

  async updateStatus(id: number, activo: boolean): Promise<ProductRecord | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE products SET activo = ? WHERE id = ?`,
      [activo ? 1 : 0, id],
    );
    if (result.affectedRows === 0) {
      return null;
    }
    return this.findById(id);
  },

  async updateImageUrl(id: number, imagenUrl: string | null): Promise<ProductRecord | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE products SET imagen_url = ? WHERE id = ?`,
      [imagenUrl, id],
    );
    if (result.affectedRows === 0) {
      return null;
    }
    return this.findById(id);
  },
};
