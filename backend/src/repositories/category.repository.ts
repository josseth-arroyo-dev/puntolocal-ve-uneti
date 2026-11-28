import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { CategoryRecord } from '../types/domain';

interface CategoryRow extends RowDataPacket {
  id: number;
  nombre: string;
  activo: number;
  created_at: Date;
}

function mapCategory(row: CategoryRow): CategoryRecord {
  return {
    id: Number(row.id),
    nombre: row.nombre,
    activo: Number(row.activo) === 1,
    created_at: row.created_at,
  };
}

export const categoryRepository = {
  async findAllActive(): Promise<CategoryRecord[]> {
    const [rows] = await pool.execute<CategoryRow[]>(
      `SELECT id, nombre, activo, created_at
       FROM categories
       WHERE activo = 1
       ORDER BY nombre ASC`,
    );
    return rows.map(mapCategory);
  },

  async findById(id: number): Promise<CategoryRecord | null> {
    const [rows] = await pool.execute<CategoryRow[]>(
      `SELECT id, nombre, activo, created_at
       FROM categories
       WHERE id = ?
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
    const [rows] = await pool.execute<CategoryRow[]>(
      `SELECT id, nombre, activo, created_at
       FROM categories
       WHERE id = ?
       LIMIT 1`,
      [result.insertId],
    );
    return mapCategory(rows[0]);
  },
};
