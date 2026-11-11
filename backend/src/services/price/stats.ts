import type { AggregatedPrices, PriceData } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
export const HISTORY_WINDOW_DAYS = 30;
export const SALES_WINDOW_DAYS = 90;
export const LIMITED_HISTORY_DAYS = 7;

const round2 = (value: number) => Math.round(value * 100) / 100;

export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export interface PriceSummary {
  average: number;
  min: number;
  max: number;
}

export function summarizePrices(values: number[]): PriceSummary {
  if (values.length === 0) return { average: 0, min: 0, max: 0 };
  return {
    average: round2(calculateAverage(values)),
    min: values.reduce((min, value) => Math.min(min, value)),
    max: values.reduce((max, value) => Math.max(max, value)),
  };
}

function withinDays(point: PriceData, days: number, now: number): boolean {
  return now - new Date(point.timestamp).getTime() < days * DAY_MS;
}

/**
 * No hay conversión de divisas, así que solo se agregan precios de una misma moneda:
 * la del cromo si hay datos en ella, y si no la más frecuente.
 */
export function pickCurrency(points: PriceData[], preferred: string): string {
  const counts = new Map<string, number>();
  for (const { currency } of points) {
    counts.set(currency, (counts.get(currency) ?? 0) + 1);
  }
  if (counts.has(preferred) || counts.size === 0) return preferred;
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? preferred;
}

/**
 * @param history Puntos almacenados, de hasta 90 días.
 * @param current Resultado de la consulta actual a los mercados.
 */
export function aggregatePrices(
  history: PriceData[],
  current: PriceData[],
  preferredCurrency: string,
  now: number = Date.now(),
): AggregatedPrices {
  const currency = pickCurrency([...current, ...history], preferredCurrency);
  const comparable = history.filter((point) => point.currency === currency);
  const last30Days = comparable.filter((point) => withinDays(point, HISTORY_WINDOW_DAYS, now));

  return {
    currency,
    last30Days: {
      sales: last30Days.filter((point) => point.listingType === 'sale'),
      listings: last30Days.filter((point) => point.listingType === 'listing'),
      ...summarizePrices(last30Days.map((point) => point.amount)),
    },
    sales90Days: comparable
      .filter((point) => point.listingType === 'sale' && withinDays(point, SALES_WINDOW_DAYS, now))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    currentListings: current.filter(
      (point) => point.listingType === 'listing' && point.currency === currency,
    ),
    dataAge: 0,
    isSimulated: [...current, ...history].some((point) => point.source === 'mock'),
  };
}

export interface DailyPrices extends PriceSummary {
  date: string;
  prices: PriceData[];
}

/** Agrupa por día natural (UTC) conservando todos los puntos de cada día (Req 11.5). */
export function groupByDay(points: PriceData[]): DailyPrices[] {
  const days = new Map<string, PriceData[]>();
  for (const point of points) {
    const date = point.timestamp.slice(0, 10);
    days.set(date, [...(days.get(date) ?? []), point]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, prices]) => ({
      date,
      prices,
      ...summarizePrices(prices.map((point) => point.amount)),
    }));
}
