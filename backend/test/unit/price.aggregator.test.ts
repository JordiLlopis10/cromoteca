import { redis } from '../../src/lib/redis';
import {
  NO_MARKET_DATA_MESSAGE,
  PriceAggregator,
  STALE_DATA_MESSAGE,
} from '../../src/services/price/aggregator';
import { GuardedProvider } from '../../src/services/price/guardedProvider';
import { CACHE_FRESH_MS } from '../../src/services/price/priceCache';
import type { PriceData, PriceProvider, PriceSource } from '../../src/services/price/types';
import { unique } from '../helpers';

function price(amount: number, source: PriceSource = 'ebay'): PriceData {
  return {
    amount,
    currency: 'EUR',
    source,
    listingType: 'listing',
    timestamp: new Date().toISOString(),
  };
}

function provider(name: PriceSource, search: PriceProvider['search']): GuardedProvider {
  return new GuardedProvider({ name, search }, null, 50);
}

const working = (name: PriceSource, ...amounts: number[]) =>
  provider(name, () => Promise.resolve(amounts.map((amount) => price(amount, name))));

const failing = (name: PriceSource) => provider(name, () => Promise.reject(new Error('caído')));

const query = () => ({
  cacheKey: `prices:${unique('card')}`,
  searchTerm: 'Messi Inter Miami Topps Chrome 2024',
  currency: 'EUR',
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('PriceAggregator', () => {
  it('combina los precios de las tres fuentes', async () => {
    const aggregator = new PriceAggregator([
      working('ebay', 10),
      working('wallapop', 15),
      working('vinted', 20),
    ]);

    const { prices, isStale } = await aggregator.getPrices(query());

    expect(isStale).toBe(false);
    expect(prices?.last30Days).toMatchObject({ average: 15, min: 10, max: 20 });
    expect(prices?.currentListings).toHaveLength(3);
  });

  it('sigue con las fuentes disponibles si alguna falla (Req 4.3, 4.4)', async () => {
    const aggregator = new PriceAggregator([
      failing('ebay'),
      working('wallapop', 15),
      working('vinted', 25),
    ]);

    const { prices } = await aggregator.getPrices(query());

    expect(prices?.last30Days.average).toBe(20);
  });

  it('descarta una fuente que no responde a tiempo sin esperar por ella', async () => {
    const aggregator = new PriceAggregator([
      provider('ebay', () => new Promise(() => undefined)),
      working('vinted', 25),
    ]);
    const startedAt = Date.now();

    const { prices } = await aggregator.getPrices(query());

    expect(prices?.last30Days.average).toBe(25);
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });

  it('avisa si todas las fuentes fallan y no hay caché (Req 4.5)', async () => {
    const aggregator = new PriceAggregator([failing('ebay'), failing('vinted')]);

    await expect(aggregator.getPrices(query())).resolves.toEqual({
      prices: null,
      isStale: false,
      message: NO_MARKET_DATA_MESSAGE,
    });
  });

  it('avisa si ninguna fuente devuelve resultados (Req 4.5)', async () => {
    const aggregator = new PriceAggregator([working('ebay'), working('vinted')]);

    const { prices, message } = await aggregator.getPrices(query());

    expect(prices).toBeNull();
    expect(message).toBe(NO_MARKET_DATA_MESSAGE);
  });

  it('sin proveedores configurados informa de que no hay datos', async () => {
    const { message } = await new PriceAggregator([]).getPrices(query());
    expect(message).toBe(NO_MARKET_DATA_MESSAGE);
  });

  it('usa la caché durante 24 horas sin consultar los mercados (Req 4.8)', async () => {
    const search = jest.fn().mockResolvedValue([price(10)]);
    const aggregator = new PriceAggregator([provider('ebay', search)]);
    const request = query();

    await aggregator.getPrices(request);
    search.mockResolvedValue([price(999)]);
    const second = await aggregator.getPrices(request);

    expect(search).toHaveBeenCalledTimes(1);
    expect(second.prices?.last30Days.average).toBe(10);
  });

  it('refresca los precios cuando la caché tiene más de 24 horas', async () => {
    const search = jest.fn().mockResolvedValue([price(10)]);
    const aggregator = new PriceAggregator([provider('ebay', search)]);
    const request = query();
    await aggregator.getPrices(request);

    const realNow = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(realNow + CACHE_FRESH_MS + 1000);
    search.mockResolvedValue([price(30)]);
    const refreshed = await aggregator.getPrices(request);

    expect(search).toHaveBeenCalledTimes(2);
    expect(refreshed.prices?.last30Days.average).toBe(30);
  });

  it('muestra la caché antigua marcada como desactualizada si fallan todas (Req 4.9)', async () => {
    const search = jest.fn().mockResolvedValue([price(10)]);
    const aggregator = new PriceAggregator([provider('ebay', search)]);
    const request = query();
    await aggregator.getPrices(request);

    const realNow = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(realNow + CACHE_FRESH_MS + 1000);
    search.mockRejectedValue(new Error('caído'));
    const result = await aggregator.getPrices(request);

    expect(result.isStale).toBe(true);
    expect(result.message).toBe(STALE_DATA_MESSAGE);
    expect(result.prices?.last30Days.average).toBe(10);
    expect(result.prices?.dataAge).toBeGreaterThanOrEqual(CACHE_FRESH_MS / 1000);
  });

  it('conserva la entrada de caché más allá de las 24 horas', async () => {
    const aggregator = new PriceAggregator([working('ebay', 10)]);
    const request = query();

    await aggregator.getPrices(request);

    await expect(redis.ttl(request.cacheKey)).resolves.toBeGreaterThan(24 * 60 * 60);
  });

  it('funciona aunque Redis no esté disponible', async () => {
    jest.spyOn(redis, 'get').mockRejectedValue(new Error('Redis caído'));
    jest.spyOn(redis, 'set').mockRejectedValue(new Error('Redis caído'));
    const aggregator = new PriceAggregator([working('ebay', 10)]);

    const { prices } = await aggregator.getPrices(query());

    expect(prices?.last30Days.average).toBe(10);
  });

  it('calcula las estadísticas con el histórico guardado (Req 11.3)', async () => {
    const aggregator = new PriceAggregator([working('ebay', 10)]);
    const store = { saveAndLoad: jest.fn().mockResolvedValue([price(10), price(30)]) };

    const { prices } = await aggregator.getPrices(query(), store);

    expect(store.saveAndLoad).toHaveBeenCalledWith([expect.objectContaining({ amount: 10 })]);
    expect(prices?.last30Days.average).toBe(20);
  });
});

describe('GuardedProvider', () => {
  it('cancela la petición al agotarse el plazo', async () => {
    let signal: AbortSignal | undefined;
    const guarded = provider('ebay', (_term, abortSignal) => {
      signal = abortSignal;
      return new Promise(() => undefined);
    });

    await expect(guarded.fetchPrices('messi')).rejects.toThrow('no ha respondido');
    expect(signal?.aborted).toBe(true);
  });

  it('no llama al proveedor si se ha agotado el cupo de peticiones', async () => {
    const search = jest.fn().mockResolvedValue([]);
    const guarded = new GuardedProvider(
      { name: 'vinted', search },
      {
        name: unique('limit'),
        limit: 1,
        windowSeconds: 60,
      },
    );

    await guarded.fetchPrices('messi');
    await expect(guarded.fetchPrices('messi')).rejects.toThrow('Cupo de peticiones agotado');

    expect(search).toHaveBeenCalledTimes(1);
  });

  it('deja de llamar a un proveedor que falla repetidamente', async () => {
    const search = jest.fn().mockRejectedValue(new Error('caído'));
    const guarded = provider('ebay', search);

    for (let i = 0; i < 5; i += 1) {
      await expect(guarded.fetchPrices('messi')).rejects.toThrow('caído');
    }
    await expect(guarded.fetchPrices('messi')).rejects.toThrow('Circuito abierto');

    expect(search).toHaveBeenCalledTimes(5);
  });
});
