import mysql from 'mysql2/promise';
import { env } from './env';

export const activeDatabaseName =
  process.env.VITEST === 'true' || env.NODE_ENV === 'test' ? env.DB_NAME_TEST : env.DB_NAME;

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: activeDatabaseName,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  decimalNumbers: true,
  charset: 'utf8mb4',
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
});

export async function checkDatabaseHealth(): Promise<boolean> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT 1 AS ping');
  return Array.isArray(rows) && rows.length > 0;
}

export async function closePool(): Promise<void> {
  await pool.end();
}
