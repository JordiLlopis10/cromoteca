import { logger } from '../../lib/logger';
import { redis } from '../../lib/redis';
import type { AggregatedPrices } from './types';

/** Los datos se consideran frescos 24 h (Req 4.7). */
export const CACHE_FRESH_MS = 24 * 60 * 60 * 1000;

/**
 * La entrada se conserva más tiempo que su frescura: si caducara a las 24 h no quedaría
 * nada que mostrar como desactualizado cuando fallan todos los mercados (Req 4.9).
 */
const CACHE_RETENTION_SECONDS = 7 * 24 * 60 * 60;

export interface CacheEntry {
  prices: AggregatedPrices;
  cachedAt: number;
}

export const cardCacheKey = (cardId: string) => `prices:${cardId}`;

export async function readPriceCache(key: string): Promise<CacheEntry | null> {
  try {
    const cached = await redis.get(key);
    return cached ? (JSON.parse(cached) as CacheEntry) : null;
  } catch (error) {
    logger.warn('No se pudo leer la caché de precios', { key, error: String(error) });
    return null;
  }
}

export async function writePriceCache(key: string, entry: CacheEntry): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(entry), 'EX', CACHE_RETENTION_SECONDS);
  } catch (error) {
    logger.warn('No se pudo escribir la caché de precios', { key, error: String(error) });
  }
}

export async function invalidatePriceCache(cardId: string): Promise<void> {
  try {
    await redis.del(cardCacheKey(cardId));
  } catch (error) {
    logger.warn('No se pudo invalidar la caché de precios', { cardId, error: String(error) });
  }
}
