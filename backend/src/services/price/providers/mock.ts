import { createHash } from 'node:crypto';
import type { PriceData, PriceProvider } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const SALES_PER_TERM = 18;
const LISTINGS_PER_TERM = 6;

/** Generador pseudoaleatorio determinista: el mismo término da siempre los mismos precios. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Proveedor de desarrollo: permite usar la aplicación sin credenciales de mercados.
 * Sus datos son inventados y la API lo indica con `isSimulated`.
 */
export class MockPriceProvider implements PriceProvider {
  readonly name = 'mock';

  async search(term: string): Promise<PriceData[]> {
    const seed = createHash('sha256').update(term).digest().readInt32LE(0);
    const random = seededRandom(seed);
    const basePrice = 2 + random() * 60;
    const now = Date.now();

    const sales = Array.from({ length: SALES_PER_TERM }, (): PriceData => {
      const daysAgo = Math.floor(random() * 85) + 1;
      return {
        amount: round2(basePrice * (0.75 + random() * 0.5)),
        currency: 'EUR',
        source: 'mock',
        listingType: 'sale',
        // Fijada al día para que las consultas sucesivas no repitan la misma venta.
        timestamp: new Date(Math.floor((now - daysAgo * DAY_MS) / DAY_MS) * DAY_MS).toISOString(),
      };
    });

    const listings = Array.from({ length: LISTINGS_PER_TERM }, (): PriceData => ({
      amount: round2(basePrice * (0.9 + random() * 0.6)),
      currency: 'EUR',
      source: 'mock',
      listingType: 'listing',
      timestamp: new Date(now).toISOString(),
    }));

    return [...sales, ...listings];
  }
}
