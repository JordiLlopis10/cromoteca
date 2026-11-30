import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import passport from 'passport';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { env, isProduction } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { asyncHandler } from './middleware/asyncHandler';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestId } from './middleware/requestId';
import { requireAuth } from './middleware/requireAuth';
import { albumRouter } from './routes/album.routes';
import { authRouter } from './routes/auth.routes';
import { cardRouter } from './routes/card.routes';
import { collectionRouter } from './routes/collection.routes';
import { exportRouter } from './routes/export.routes';
import { playerRouter } from './routes/player.routes';
import { priceRouter } from './routes/price.routes';
import { searchRouter } from './routes/search.routes';
import { statisticsRouter } from './routes/statistics.routes';
import { wishlistRouter } from './routes/wishlist.routes';
import { localStorageDirectory } from './storage';

function apiRouter(): Router {
  const router = Router();

  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok' });
    }),
  );

  router.use('/auth', authRouter);
  // Todo lo demás requiere sesión.
  router.use('/cards', requireAuth, cardRouter);
  router.use('/collections', requireAuth, collectionRouter);
  router.use('/search', requireAuth, searchRouter);
  router.use('/prices', requireAuth, priceRouter);
  router.use('/albums', requireAuth, albumRouter);
  router.use('/wishlist', requireAuth, wishlistRouter);
  router.use('/statistics', requireAuth, statisticsRouter);
  router.use('/export', requireAuth, exportRouter);
  router.use('/players', requireAuth, playerRouter);

  return router;
}

function mountApiDocs(app: Express): void {
  const specPath = path.resolve(__dirname, '../openapi.yaml');
  if (!fs.existsSync(specPath)) return;
  const spec = YAML.parse(fs.readFileSync(specPath, 'utf8')) as swaggerUi.JsonObject;
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
}

export function createApp(): Express {
  const app = express();

  // Detrás de Nginx: necesario para conocer la IP real del cliente.
  app.set('trust proxy', 1);

  app.use(requestId);
  app.use(
    helmet({
      // Las imágenes se sirven desde el origen de la API y las usa el del frontend.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
    }),
  );
  app.use(compression());
  app.use(
    morgan(isProduction ? 'combined' : 'dev', {
      skip: () => env.NODE_ENV === 'test',
      stream: { write: (message) => logger.info(message.trim()) },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(passport.initialize());

  if (env.STORAGE_DRIVER === 'local') {
    app.use('/media', express.static(localStorageDirectory, { immutable: true, maxAge: '30d' }));
  }

  mountApiDocs(app);
  app.use('/api', apiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
