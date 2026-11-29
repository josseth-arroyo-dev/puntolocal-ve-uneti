import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { env } from '../config/env';
import { logger } from '../utils/logger';

function validateDbIdentifier(name: string): string {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`Nombre de base de datos inválido: ${name}`);
  }
  return name;
}

function splitSqlStatements(sqlContent: string): string[] {
  const withoutComments = sqlContent
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  return withoutComments
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

function requireSeedVar(value: string | undefined, varName: string): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`La variable de entorno ${varName} es obligatoria para ejecutar el seed.`);
  }
  return value.trim();
}

async function runSeeds(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const isTest = args.has('--test');
  const targetDb = validateDbIdentifier(isTest ? env.DB_NAME_TEST : env.DB_NAME);

  const adminUsername = requireSeedVar(env.SEED_ADMIN_USERNAME, 'SEED_ADMIN_USERNAME');
  const adminPassword = requireSeedVar(env.SEED_ADMIN_PASSWORD, 'SEED_ADMIN_PASSWORD');
  const cajeroUsername = requireSeedVar(env.SEED_CAJERO_USERNAME, 'SEED_CAJERO_USERNAME');
  const cajeroPassword = requireSeedVar(env.SEED_CAJERO_PASSWORD, 'SEED_CAJERO_PASSWORD');
  const initialBcvRate = env.SEED_INITIAL_BCV_RATE ?? 45.5;

  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: targetDb,
    decimalNumbers: true,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
  });

  try {
    // 1. Usuarios iniciales (ADMIN y CAJERO) — idempotente sobre username UNIQUE
    const adminHash = await bcrypt.hash(adminPassword, env.BCRYPT_ROUNDS);
    const cajeroHash = await bcrypt.hash(cajeroPassword, env.BCRYPT_ROUNDS);

    await conn.execute(
      `INSERT IGNORE INTO users (nombre, username, password_hash, rol, activo)
       VALUES (?, ?, ?, 'ADMIN', 1)`,
      ['Administrador General', adminUsername, adminHash],
    );

    await conn.execute(
      `INSERT IGNORE INTO users (nombre, username, password_hash, rol, activo)
       VALUES (?, ?, ?, 'CAJERO', 1)`,
      ['Cajero Principal', cajeroUsername, cajeroHash],
    );

    const [adminRows] = await conn.execute<mysql.RowDataPacket[]>(
      'SELECT id FROM users WHERE username = ? LIMIT 1',
      [adminUsername],
    );
    const adminId = Number(adminRows[0]?.id);
    if (!adminId) {
      throw new Error('No se pudo obtener el identificador del usuario ADMIN semilla.');
    }

    // 2. Tasa BCV inicial vigente (solo si aún no existe ninguna tasa vigente)
    const [rateCountRows] = await conn.execute<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM exchange_rates WHERE vigente = 1',
    );
    const activeRates = Number(rateCountRows[0]?.total ?? 0);

    if (activeRates === 0) {
      await conn.execute(
        `INSERT INTO exchange_rates (tasa_bs_por_usd, fuente, fecha_referencia, vigente, user_id)
         VALUES (?, 'BCV_MANUAL', CURDATE(), 1, ?)`,
        [initialBcvRate, adminId],
      );
    }

    // 3. Seeds SQL de métodos de pago, categorías y productos papelería (INSERT IGNORE)
    const seedsDir = path.resolve(__dirname, '../../../database/seeds');
    const seedFiles = fs
      .readdirSync(seedsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of seedFiles) {
      const fullPath = path.join(seedsDir, file);
      const sqlContent = fs.readFileSync(fullPath, 'utf8');
      const statements = splitSqlStatements(sqlContent);
      for (const statement of statements) {
        await conn.query(statement);
      }
    }

    // 4. Resumen de conteos actuales (sin exponer secretos)
    const [[usersCount]] = await conn.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS total FROM users');
    const [[ratesCount]] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM exchange_rates WHERE vigente = 1',
    );
    const [[methodsCount]] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM payment_methods',
    );
    const [[categoriesCount]] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM categories',
    );
    const [[productsCount]] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM products',
    );
    const [[alertsCount]] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM products WHERE activo = 1 AND stock_actual <= stock_minimo',
    );

    logger.info('Seeds aplicados de forma idempotente', {
      database: targetDb,
      users: Number(usersCount.total),
      activeExchangeRates: Number(ratesCount.total),
      paymentMethods: Number(methodsCount.total),
      categories: Number(categoriesCount.total),
      products: Number(productsCount.total),
      stockAlerts: Number(alertsCount.total),
    });
  } finally {
    await conn.end();
  }
}

runSeeds().catch((err) => {
  logger.error('Error ejecutando seeds MySQL', {
    errorMessage: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
