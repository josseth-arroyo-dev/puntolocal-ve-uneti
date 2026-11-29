import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { CategoryRecord } from '../types/domain';

interface CategoryRow extends RowDataPacket {
  id: number;
  nombre: string;
  activo: number;
  total_productos?: number;
  created_at: Date;
}

function mapCategory(row: CategoryRow): CategoryRecord {
  return {
    id: Number(row.id),
    nombre: row.nombre,
    activo: Number(row.activo) === 1,
    total_productos: Number(row.total_productos ?? 0),
    created_at: row.created_at,
  };
}

export const categoryRepository = {
  async findAll(includeInactive = false): Promise<CategoryRecord[]> {
    const whereClause = includeInactive ? '' : 'WHERE c.activo = 1';
    const [rows] = await pool.execute<CategoryRow[]>(
      `SELECT c.id, c.nombre, c.activo, c.created_at,
              COUNT(p.id) AS total_productos
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       ${whereClause}
       GROUP BY c.id, c.nombre, c.activo, c.created_at
       ORDER BY c.nombre ASC`,
    );
    return rows.map(mapCategory);
  },

  async findById(id: number): Promise<CategoryRecord | null> {
    const [rows] = await pool.execute<CategoryRow[]>(
      `SELECT c.id, c.nombre, c.activo, c.created_at,
              COUNT(p.id) AS total_productos
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       WHERE c.id = ?
       GROUP BY c.id, c.nombre, c.activo, c.created_at
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapCategory(rows[0]) : null;
  },

  async create(nombre: string): Promise<CategoryRecord> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO categories (nombre, activo) VALUES (?, 1)`,
      [nombre],
    );
    const created = await this.findById(result.insertId);
    return created!;
  },

  async update(id: number, nombre: string): Promise<CategoryRecord | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE categories SET nombre = ? WHERE id = ?`,
      [nombre, id],
    );
    if (result.affectedRows === 0) return null;
    return this.findById(id);
  },

  async updateStatus(id: number, activo: boolean): Promise<CategoryRecord | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE categories SET activo = ? WHERE id = ?`,
      [activo ? 1 : 0, id],
    );
    if (result.affectedRows === 0) return null;
    return this.findById(id);
  },
};
