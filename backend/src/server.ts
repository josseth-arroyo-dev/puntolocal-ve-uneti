import { app } from './app';
import { closePool } from './config/database';
import { env } from './config/env';
import { startExchangeRateScheduler } from './jobs/exchangeRateScheduler';
import { logger } from './utils/logger';

let stopExchangeRateScheduler: () => void = () => {};

const server = app.listen(env.PORT, () => {
  logger.info('PuntoLocal VE API iniciada', {
    port: env.PORT,
    appMode: env.APP_MODE,
    nodeEnv: env.NODE_ENV,
  });
  stopExchangeRateScheduler = startExchangeRateScheduler();
});

async function shutdown(signal: string): Promise<void> {
  logger.info('Señal de apagado recibida', { signal });
  stopExchangeRateScheduler();
  server.close(async () => {
    try {
      await closePool();
      logger.info('Pool MySQL cerrado correctamente');
      process.exit(0);
    } catch (err) {
      logger.error('Error al cerrar pool MySQL', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
