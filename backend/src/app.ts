import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { notFoundHandler } from './middlewares/notFound';
import { UPLOADS_ROOT_DIR } from './middlewares/upload.middleware';
import { apiRouter } from './routes';

export function createApp(): Express {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy:
        env.APP_MODE === 'local'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                fontSrc: ["'self'", 'data:'],
                imgSrc: ["'self'", 'data:', 'blob:'],
                connectSrc: ["'self'"],
              },
            }
          : undefined,
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: env.APP_MODE === 'local' ? true : allowedOrigins,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  // Servir imágenes locales de productos 100% offline
  app.use('/uploads', express.static(UPLOADS_ROOT_DIR));

  app.use('/api/v1', apiRouter);
  app.use('/api', notFoundHandler);

  // En APP_MODE=local (y en despliegue contenedorizado si existe frontend/dist),
  // Express sirve el frontend compilado directamente sin requerir internet ni servidores extra.
  const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
  const shouldServeFrontend =
    (env.APP_MODE === 'local' || env.NODE_ENV === 'production') &&
    fs.existsSync(path.join(frontendDistDir, 'index.html'));

  if (shouldServeFrontend) {
    app.use(express.static(frontendDistDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(frontendDistDir, 'index.html'));
    });
  } else {
    app.use(notFoundHandler);
  }

  app.use(errorHandler);

  return app;
}

export const app = createApp();
