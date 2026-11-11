import {
  aggregatePrices,
  calculateAverage,
  groupByDay,
  pickCurrency,
  summarizePrices,
} from '../../src/services/price/stats';
import type { PriceData } from '../../src/services/price/types';

const NOW = new Date('2026-06-15T12:00:00Z').getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function point(overrides: Partial<PriceData> & { daysAgo?: number } = {}): PriceData {
  const { daysAgo = 1, ...rest } = overrides;
  return {
    amount: 10,
    currency: 'EUR',
    source: 'ebay',
    listingType: 'listing',
    timestamp: new Date(NOW - daysAgo * DAY_MS).toISOString(),
    ...rest,
  };
}

describe('calculateAverage', () => {
  it('calcula la media aritmética', () => {
    expect(calculateAverage([10, 20, 30])).toBe(20);
  });

  it('devuelve 0 sin datos', () => {
    expect(calculateAverage([])).toBe(0);
  });
});

describe('summarizePrices', () => {
  it('calcula media, mínimo y máximo', () => {
    expect(summarizePrices([10, 15])).toEqual({ average: 12.5, min: 10, max: 15 });
  });

  it('devuelve ceros sin datos en lugar de Infinity', () => {
    expect(summarizePrices([])).toEqual({ average: 0, min: 0, max: 0 });
  });

  it('redondea la media a 2 decimales', () => {
    expect(summarizePrices([1, 1, 2]).average).toBe(1.33);
  });

  it('funciona con muchos puntos sin desbordar la pila', () => {
    const values = Array.from({ length: 200_000 }, (_, index) => index + 1);
    expect(summarizePrices(values)).toMatchObject({ min: 1, max: 200_000 });
  });
});

describe('pickCurrency', () => {
  it('prefiere la moneda del cromo si hay datos en ella', () => {
    expect(pickCurrency([point({ currency: 'GBP' }), point()], 'EUR')).toBe('EUR');
  });

  it('usa la moneda más frecuente si no hay datos en la del cromo', () => {
    const points = [
      point({ currency: 'GBP' }),
      point({ currency: 'USD' }),
      point({ currency: 'GBP' }),
    ];
    expect(pickCurrency(points, 'EUR')).toBe('GBP');
  });

  it('sin datos mantiene la moneda del cromo', () => {
    expect(pickCurrency([], 'EUR')).toBe('EUR');
  });
});

describe('aggregatePrices', () => {
  it('separa ventas y anuncios de los últimos 30 días', () => {
    const history = [
      point({ listingType: 'sale', amount: 10 }),
      point({ listingType: 'listing', amount: 20 }),
    ];

    const result = aggregatePrices(history, [], 'EUR', NOW);

    expect(result.last30Days.sales).toHaveLength(1);
    expect(result.last30Days.listings).toHaveLength(1);
    expect(result.last30Days).toMatchObject({ average: 15, min: 10, max: 20 });
  });

  it('excluye de las estadísticas los puntos de más de 30 días', () => {
    const history = [point({ amount: 10, daysAgo: 29 }), point({ amount: 500, daysAgo: 31 })];

    const result = aggregatePrices(history, [], 'EUR', NOW);

    expect(result.last30Days).toMatchObject({ average: 10, min: 10, max: 10 });
  });

  it('conserva las ventas de hasta 90 días (Req 4.6)', () => {
    const history = [
      point({ listingType: 'sale', daysAgo: 45 }),
      point({ listingType: 'sale', daysAgo: 89 }),
      point({ listingType: 'sale', daysAgo: 91 }),
      point({ listingType: 'listing', daysAgo: 45 }),
    ];

    expect(aggregatePrices(history, [], 'EUR', NOW).sales90Days).toHaveLength(2);
  });

  it('ordena las ventas de la más reciente a la más antigua', () => {
    const history = [
      point({ listingType: 'sale', daysAgo: 45, amount: 1 }),
      point({ listingType: 'sale', daysAgo: 2, amount: 2 }),
      point({ listingType: 'sale', daysAgo: 20, amount: 3 }),
    ];

    const { sales90Days } = aggregatePrices(history, [], 'EUR', NOW);

    expect(sales90Days.map((sale) => sale.amount)).toEqual([2, 3, 1]);
  });

  it('no mezcla monedas en los cálculos', () => {
    const history = [point({ amount: 10 }), point({ amount: 1000, currency: 'JPY' })];

    const result = aggregatePrices(history, [], 'EUR', NOW);

    expect(result.currency).toBe('EUR');
    expect(result.last30Days).toMatchObject({ average: 10, max: 10 });
  });

  it('solo incluye anuncios en los listados actuales', () => {
    const current = [point({ listingType: 'listing' }), point({ listingType: 'sale' })];

    expect(aggregatePrices(current, current, 'EUR', NOW).currentListings).toHaveLength(1);
  });

  it('marca como simulados los datos del proveedor mock', () => {
    expect(aggregatePrices([point({ source: 'mock' })], [], 'EUR', NOW).isSimulated).toBe(true);
    expect(aggregatePrices([point()], [], 'EUR', NOW).isSimulated).toBe(false);
  });
});

describe('groupByDay', () => {
  it('agrupa por día natural y calcula estadísticas diarias', () => {
    const days = groupByDay([
      point({ amount: 10, timestamp: '2026-06-01T08:00:00.000Z' }),
      point({ amount: 20, timestamp: '2026-06-01T20:00:00.000Z' }),
      point({ amount: 30, timestamp: '2026-06-02T08:00:00.000Z' }),
    ]);

    expect(days).toHaveLength(2);
    expect(days[0]).toMatchObject({ date: '2026-06-01', average: 15, min: 10, max: 20 });
  });

  it('conserva todos los puntos del mismo día (Req 11.5)', () => {
    const days = groupByDay([
      point({ timestamp: '2026-06-01T08:00:00.000Z' }),
      point({ timestamp: '2026-06-01T09:00:00.000Z' }),
    ]);

    expect(days[0]?.prices).toHaveLength(2);
  });

  it('ordena los días cronológicamente', () => {
    const days = groupByDay([
      point({ timestamp: '2026-06-03T08:00:00.000Z' }),
      point({ timestamp: '2026-06-01T08:00:00.000Z' }),
    ]);

    expect(days.map((day) => day.date)).toEqual(['2026-06-01', '2026-06-03']);
  });
});
