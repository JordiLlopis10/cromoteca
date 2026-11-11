import { logger } from '../../lib/logger';
import { GuardedProvider } from './guardedProvider';
import { CACHE_FRESH_MS, readPriceCache, writePriceCache, type CacheEntry } from './priceCache';
import { aggregatePrices } from './stats';
import type { AggregatedPrices, PriceData, PriceResult } from './types';

export const NO_MARKET_DATA_MESSAGE = 'No se han encontrado datos de mercado para este cromo';
export const STALE_DATA_MESSAGE =
  'Los mercados no están disponibles: los precios mostrados pueden estar desactualizados';

export interface PriceQuery {
  cacheKey: string;
  searchTerm: string;
  currency: string;
}

/** Persistencia del histórico. Los cromos deseados no la tienen: aún no existe el cromo. */
export interface PriceHistoryStore {
  /** Guarda los puntos nuevos y devuelve el histórico disponible. */
  saveAndLoad(points: PriceData[]): Promise<PriceData[]>;
}

export class PriceAggregator {
  constructor(private readonly providers: GuardedProvider[]) {}

  private withAge(entry: CacheEntry, now: number): AggregatedPrices {
    return { ...entry.prices, dataAge: Math.floor((now - entry.cachedAt) / 1000) };
  }

  private async fetchFromMarkets(searchTerm: string): Promise<PriceData[]> {
    const results = await Promise.allSettled(
      this.providers.map((provider) => provider.fetchPrices(searchTerm)),
    );

    return results.flatMap((result, index) => {
      if (result.status === 'fulfilled') return result.value;
      logger.warn('Fuente de precios sin respuesta', {
        source: this.providers[index]?.name,
        error: String(result.reason),
      });
      return [];
    });
  }

  async getPrices(query: PriceQuery, store?: PriceHistoryStore): Promise<PriceResult> {
    const now = Date.now();
    const cached = await readPriceCache(query.cacheKey);

    if (cached && now - cached.cachedAt < CACHE_FRESH_MS) {
      return { prices: this.withAge(cached, now), isStale: false, message: null };
    }

    const fetched = await this.fetchFromMarkets(query.searchTerm);

    if (fetched.length === 0) {
      return cached
        ? { prices: this.withAge(cached, now), isStale: true, message: STALE_DATA_MESSAGE }
        : { prices: null, isStale: false, message: NO_MARKET_DATA_MESSAGE };
    }

    const history = store ? await store.saveAndLoad(fetched) : fetched;
    const prices = aggregatePrices(history, fetched, query.currency, now);
    await writePriceCache(query.cacheKey, { prices, cachedAt: now });
    return { prices, isStale: false, message: null };
  }
}
