import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { UserPublic, UserRecord, UserRole } from '../types/domain';

interface UserRow extends RowDataPacket {
  id: number;
  nombre: string;
  username: string;
  password_hash: string;
  rol: UserRole;
  activo: number;
  created_at: Date;
  updated_at: Date;
}

interface UserPublicRow extends RowDataPacket {
  id: number;
  nombre: string;
  username: string;
  rol: UserRole;
  activo: number;
  created_at: Date;
  updated_at: Date;
}

function mapUserPublic(row: UserPublicRow): UserPublic {
  return {
    id: Number(row.id),
    nombre: row.nombre,
    username: row.username,
    rol: row.rol,
    activo: Number(row.activo) === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export const userRepository = {
  async findByUsername(username: string): Promise<UserRecord | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, nombre, username, password_hash, rol, activo, created_at, updated_at
       FROM users
       WHERE username = ?
       LIMIT 1`,
      [username],
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      id: Number(row.id),
      nombre: row.nombre,
      username: row.username,
      password_hash: row.password_hash,
      rol: row.rol,
      activo: Number(row.activo),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  },

  async findById(id: number): Promise<UserRecord | null> {
    const [rows] = await pool.execute<UserRow[]>(
      `SELECT id, nombre, username, password_hash, rol, activo, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      id: Number(row.id),
      nombre: row.nombre,
      username: row.username,
      password_hash: row.password_hash,
      rol: row.rol,
      activo: Number(row.activo),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  },

  async findAll(): Promise<UserPublic[]> {
    const [rows] = await pool.execute<UserPublicRow[]>(
      `SELECT id, nombre, username, rol, activo, created_at, updated_at
       FROM users
       ORDER BY id ASC`,
    );
    return rows.map(mapUserPublic);
  },

  async create(params: {
    nombre: string;
    username: string;
    passwordHash: string;
    rol: UserRole;
  }): Promise<UserPublic> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO users (nombre, username, password_hash, rol, activo)
       VALUES (?, ?, ?, ?, 1)`,
      [params.nombre, params.username, params.passwordHash, params.rol],
    );

    const [rows] = await pool.execute<UserPublicRow[]>(
      `SELECT id, nombre, username, rol, activo, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [result.insertId],
    );
    return mapUserPublic(rows[0]);
  },

  async update(
    id: number,
    params: {
      nombre: string;
      username: string;
      rol: UserRole;
      passwordHash?: string;
    },
  ): Promise<UserPublic | null> {
    let result: ResultSetHeader;
    if (params.passwordHash) {
      [result] = await pool.execute<ResultSetHeader>(
        `UPDATE users
         SET nombre = ?, username = ?, rol = ?, password_hash = ?
         WHERE id = ?`,
        [params.nombre, params.username, params.rol, params.passwordHash, id],
      );
    } else {
      [result] = await pool.execute<ResultSetHeader>(
        `UPDATE users
         SET nombre = ?, username = ?, rol = ?
         WHERE id = ?`,
        [params.nombre, params.username, params.rol, id],
      );
    }

    if (result.affectedRows === 0) return null;

    const [rows] = await pool.execute<UserPublicRow[]>(
      `SELECT id, nombre, username, rol, activo, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapUserPublic(rows[0]) : null;
  },

  async updateStatus(id: number, activo: boolean): Promise<UserPublic | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE users SET activo = ? WHERE id = ?`,
      [activo ? 1 : 0, id],
    );
    if (result.affectedRows === 0) return null;

    const [rows] = await pool.execute<UserPublicRow[]>(
      `SELECT id, nombre, username, rol, activo, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );
    return rows.length > 0 ? mapUserPublic(rows[0]) : null;
  },
};
