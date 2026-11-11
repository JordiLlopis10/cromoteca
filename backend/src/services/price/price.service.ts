import { env } from '../../config/env';
import type { Card as CardRow, PriceHistory } from '../../generated/prisma/client';
import { AuthorizationError, NotFoundError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { PriceAggregator, type PriceHistoryStore } from './aggregator';
import { GuardedProvider } from './guardedProvider';
import { cardCacheKey } from './priceCache';
import { EbayProvider } from './providers/ebay';
import { MockPriceProvider } from './providers/mock';
import { VintedProvider } from './providers/vinted';
import { WallapopProvider } from './providers/wallapop';
import {
  groupByDay,
  HISTORY_WINDOW_DAYS,
  LIMITED_HISTORY_DAYS,
  SALES_WINDOW_DAYS,
  summarizePrices,
  type DailyPrices,
  type PriceSummary,
} from './stats';
import type { ListingType, PriceData, PriceResult, PriceSource } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

function createProviders(): GuardedProvider[] {
  if (env.PRICE_PROVIDER_MOCK) {
    return [new GuardedProvider(new MockPriceProvider(), null)];
  }

  const providers: GuardedProvider[] = [];
  if (env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET) {
    providers.push(
      new GuardedProvider(
        new EbayProvider({
          clientId: env.EBAY_CLIENT_ID,
          clientSecret: env.EBAY_CLIENT_SECRET,
          baseUrl: env.EBAY_BASE_URL,
          marketplaceId: env.EBAY_MARKETPLACE_ID,
          insightsEnabled: env.EBAY_INSIGHTS_ENABLED,
        }),
        { name: 'ebay', limit: 5000, windowSeconds: 24 * 60 * 60 },
      ),
    );
  }
  if (env.WALLAPOP_API_URL) {
    providers.push(
      new GuardedProvider(new WallapopProvider({ baseUrl: env.WALLAPOP_API_URL }), {
        name: 'wallapop',
        limit: 100,
        windowSeconds: 60,
      }),
    );
  }
  if (env.VINTED_API_URL) {
    providers.push(
      new GuardedProvider(new VintedProvider({ baseUrl: env.VINTED_API_URL }), {
        name: 'vinted',
        limit: 1000,
        windowSeconds: 60 * 60,
      }),
    );
  }
  return providers;
}

export const priceAggregator = new PriceAggregator(createProviders());

export function buildSearchTerm(
  card: Pick<CardRow, 'playerName' | 'team' | 'collectionName' | 'season'>,
): string {
  return `${card.playerName} ${card.team} ${card.collectionName} ${card.season}`;
}

function toPriceData(row: PriceHistory): PriceData {
  return {
    amount: row.amount.toNumber(),
    currency: row.currency,
    source: row.source as PriceSource,
    listingType: row.listingType as ListingType,
    timestamp: row.recordedAt.toISOString(),
    url: row.listingUrl ?? undefined,
  };
}

function loadHistory(cardId: string, days: number): Promise<PriceHistory[]> {
  return prisma.priceHistory.findMany({
    where: { cardId, recordedAt: { gte: new Date(Date.now() - days * DAY_MS) } },
    orderBy: { recordedAt: 'asc' },
  });
}

const saleKey = (point: PriceData) => `${point.source}|${point.timestamp}|${point.amount}`;

/** Las ventas pasadas vuelven en cada consulta: solo se guardan las que aún no están. */
export function cardHistoryStore(cardId: string): PriceHistoryStore {
  return {
    async saveAndLoad(points) {
      const stored = (await loadHistory(cardId, SALES_WINDOW_DAYS)).map(toPriceData);
      const knownSales = new Set(
        stored.filter((point) => point.listingType === 'sale').map(saleKey),
      );
      const fresh = points.filter(
        (point) => point.listingType === 'listing' || !knownSales.has(saleKey(point)),
      );

      await prisma.priceHistory.createMany({
        data: fresh.map((point) => ({
          cardId,
          amount: point.amount,
          currency: point.currency,
          source: point.source,
          listingType: point.listingType,
          listingUrl: point.url,
          recordedAt: new Date(point.timestamp),
        })),
      });
      return [...stored, ...fresh];
    },
  };
}

async function getOwnedCard(cardId: string, userId: string): Promise<CardRow> {
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card) {
    throw new NotFoundError('Cromo no encontrado', { cardId });
  }
  if (card.userId !== userId) {
    throw new AuthorizationError('Este cromo no te pertenece');
  }
  return card;
}

export async function getCardPrices(cardId: string, userId: string): Promise<PriceResult> {
  const card = await getOwnedCard(cardId, userId);
  return priceAggregator.getPrices(
    {
      cacheKey: cardCacheKey(card.id),
      searchTerm: buildSearchTerm(card),
      currency: card.currency,
    },
    cardHistoryStore(card.id),
  );
}

export interface PriceHistoryResult {
  history: DailyPrices[];
  summary: PriceSummary & { currency: string | null; count: number };
  notice: 'limited' | 'none' | null;
  message: string | null;
}

export async function getPriceHistory(
  cardId: string,
  userId: string,
  days: number = HISTORY_WINDOW_DAYS,
): Promise<PriceHistoryResult> {
  const card = await getOwnedCard(cardId, userId);
  const points = (await loadHistory(card.id, days)).map(toPriceData);
  const history = groupByDay(points);

  // Mismo criterio que los precios agregados: sin conversión, una sola moneda.
  const inCardCurrency = points.filter((point) => point.currency === card.currency);
  const summaryPoints = inCardCurrency.length > 0 ? inCardCurrency : points;
  const summary = {
    ...summarizePrices(summaryPoints.map((point) => point.amount)),
    currency: summaryPoints[0]?.currency ?? null,
    count: summaryPoints.length,
  };

  if (history.length === 0) {
    return {
      history,
      summary,
      notice: 'none',
      message: 'No hay historial de precios reciente disponible',
    };
  }
  if (history.length < LIMITED_HISTORY_DAYS) {
    return {
      history,
      summary,
      notice: 'limited',
      message: 'Datos históricos limitados: hay menos de 7 días de precios registrados',
    };
  }
  return { history, summary, notice: null, message: null };
}

export async function prunePriceHistory(): Promise<number> {
  const { count } = await prisma.priceHistory.deleteMany({
    where: { recordedAt: { lt: new Date(Date.now() - SALES_WINDOW_DAYS * DAY_MS) } },
  });
  return count;
}
