import fs from 'node:fs';
import path from 'node:path';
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

async function runMigrations(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const isTest = args.has('--test');
  const isReset = args.has('--reset');

  if (isReset && !isTest) {
    throw new Error('La bandera --reset solo está permitida junto con --test.');
  }

  const targetDb = validateDbIdentifier(isTest ? env.DB_NAME_TEST : env.DB_NAME);

  if (isReset && (targetDb === env.DB_NAME || !targetDb.endsWith('_test'))) {
    throw new Error(
      'Seguridad: --reset requiere una base de datos distinta a DB_NAME y terminada en "_test".',
    );
  }

  const serverConn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
  });

  try {
    if (isReset) {
      await serverConn.query(`DROP DATABASE IF EXISTS \`${targetDb}\``);
    }

    await serverConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${targetDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await serverConn.query(`USE \`${targetDb}\``);

    await serverConn.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (filename)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const migrationsDir = path.resolve(__dirname, '../../../database/migrations');
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    const [appliedRows] = await serverConn.query<mysql.RowDataPacket[]>(
      'SELECT filename FROM schema_migrations',
    );
    const appliedSet = new Set(appliedRows.map((row) => String(row.filename)));

    let executedCount = 0;

    for (const file of migrationFiles) {
      if (appliedSet.has(file)) {
        logger.info('Migración ya aplicada (omitida)', { file, database: targetDb });
        continue;
      }

      const fullPath = path.join(migrationsDir, file);
      const sqlContent = fs.readFileSync(fullPath, 'utf8');
      const statements = splitSqlStatements(sqlContent);

      for (const statement of statements) {
        try {
          await serverConn.query(statement);
        } catch (err) {
          const mysqlErr = err as { errno?: number; code?: string };
          const isCreateIndex = /^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(statement);
          if (isCreateIndex && (mysqlErr.errno === 1061 || mysqlErr.code === 'ER_DUP_KEYNAME')) {
            logger.warn('Índice ya existente (omitido para idempotencia)', {
              file,
              database: targetDb,
            });
            continue;
          }
          throw err;
        }
      }

      await serverConn.execute('INSERT INTO schema_migrations (filename) VALUES (?)', [file]);
      executedCount += 1;
      logger.info('Migración aplicada correctamente', { file, database: targetDb });
    }

    logger.info('Proceso de migración completado', {
      database: targetDb,
      totalFiles: migrationFiles.length,
      newlyApplied: executedCount,
    });
  } finally {
    await serverConn.end();
  }
}

runMigrations().catch((err) => {
  logger.error('Error ejecutando migraciones MySQL', {
    errorMessage: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
