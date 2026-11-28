import { Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/database';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { sendError, sendSuccess } from '../utils/response';

export async function getHealth(_req: Request, res: Response): Promise<Response> {
  try {
    const dbOk = await checkDatabaseHealth();
    if (!dbOk) {
      return sendError(res, 503, 'DATABASE_UNAVAILABLE', 'No se pudo verificar conexión a MySQL');
    }

    return sendSuccess(
      res,
      {
        status: 'ok',
        app_mode: env.APP_MODE,
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
      'Servicio operativo',
      200,
    );
  } catch (err) {
    logger.error('Health check failed', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return sendError(
      res,
      503,
      'DATABASE_UNAVAILABLE',
      'Error al conectar con la base de datos MySQL',
    );
  }
}
