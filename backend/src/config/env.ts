import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const candidateEnvPaths = [
  path.resolve(__dirname, '../../../.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../.env'),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.trim().toLowerCase() === 'true';
  });

const envSchema = z
  .object({
    APP_MODE: z.enum(['local', 'demo']).default('local'),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),

    DB_HOST: z.string().min(1).default('127.0.0.1'),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DB_USER: z.string().min(1, 'DB_USER es obligatorio'),
    DB_PASSWORD: z.string().default(''),
    DB_NAME: z.string().min(1, 'DB_NAME es obligatorio'),
    DB_NAME_TEST: z.string().min(1).default('puntolocal_ve_test'),
    DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
    DB_SSL: booleanFromEnv.default(false),

    JWT_SECRET: z
      .string()
      .min(16, 'JWT_SECRET debe tener al menos 16 caracteres (recomendado >= 32)'),
    JWT_EXPIRES_IN: z.string().min(1).default('12h'),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(10),

    CORS_ORIGIN: z.string().default('http://localhost:5173'),

    STORE_NAME: z.string().min(1).default('Papelería Ejemplo C.A.'),
    STORE_RIF: z.string().min(1).default('J-00000000-0'),
    STORE_ADDRESS: z.string().min(1).default('Dirección local del comercio'),
    STORE_PHONE: z.string().min(1).default('0414-0000000'),

    SEED_ADMIN_USERNAME: z.string().optional(),
    SEED_ADMIN_PASSWORD: z.string().optional(),
    SEED_CAJERO_USERNAME: z.string().optional(),
    SEED_CAJERO_PASSWORD: z.string().optional(),
    SEED_INITIAL_BCV_RATE: z.coerce.number().positive().optional(),

    BCV_API_URL: z.string().url().default('https://ve.dolarapi.com/v1/dolares/oficial'),
    BCV_AUTO_SYNC_ENABLED: booleanFromEnv.default(true),
    BCV_SYNC_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(5000),
  })
  .superRefine((data, ctx) => {
    // En APP_MODE=local (ej. XAMPP), DB_PASSWORD puede ser "".
    // En APP_MODE=demo (nube), DB_PASSWORD es obligatorio.
    if (data.APP_MODE === 'demo' && data.DB_PASSWORD.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DB_PASSWORD'],
        message: 'DB_PASSWORD es obligatorio cuando APP_MODE=demo',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Configuración .env inválida: ${details}`);
}

export const env = parsed.data;
export type AppEnv = typeof env;
