import { logger } from './logger';
import { redis } from './redis';

export interface RateLimit {
  name: string;
  limit: number;
  windowSeconds: number;
}

/** Ventana fija global en Redis: el cupo de las APIs externas es por aplicación. */
export async function tryAcquire({ name, limit, windowSeconds }: RateLimit): Promise<boolean> {
  const window = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = `ratelimit:${name}:${window}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    return count <= limit;
  } catch (error) {
    logger.warn('Limitador de peticiones sin Redis', { name, error: String(error) });
    return true;
  }
}
