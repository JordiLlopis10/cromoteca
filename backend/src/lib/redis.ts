import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

function createRedisClient(): Redis {
  if (env.REDIS_URL.startsWith('memory://')) {
    // Redis simulado en proceso para tests y `npm run dev:local`. Es dependencia de
    // desarrollo: en producción nunca se llega aquí.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RedisMock = require('ioredis-mock') as typeof Redis;
    return new RedisMock();
  }

  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 2,
    enableOfflineQueue: false,
    lazyConnect: false,
  });
  client.on('error', (error: Error) => {
    logger.warn('Redis no disponible', { error: error.message });
  });
  return client;
}

export const redis = createRedisClient();
