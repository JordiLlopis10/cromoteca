import { prisma } from '../lib/prisma';
import { toCard, type Card } from './card.service';
import { calculateCompletion } from './collection.service';

const TOP_CARDS_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const MARKET_WINDOW_DAYS = 30;

const round2 = (value: number) => Math.round(value * 100) / 100;

export interface CollectionCompletion {
  collectionId: string;
  collectionName: string;
  season: number;
  totalCards: number;
  ownedCards: number;
  completionPercentage: number;
}

export interface CollectionStatistics {
  totalCards: number;
  cardsByAcquisition: { purchased: number; packOpening: number };
  collectionsByCompletion: CollectionCompletion[];
  topValuableCards: Array<{ card: Card; currentMarketPrice: number }>;
  message: string | null;
  marketDataMessage: string | null;
}

export interface CurrencyInvestment {
  currency: string;
  totalInvestment: number;
  breakdown: { directPurchases: number; packOpenings: number };
}

export interface InvestmentStatistics extends CurrencyInvestment {
  /** Las sumas no mezclan monedas: aquí está el desglose si hay más de una. */
  byCurrency: CurrencyInvestment[];
  estimatedValue: number;
  roi: number | null;
  pricedCards: number;
}

interface CardMarketValue {
  cardId: string;
  value: number;
}

/**
 * Valor de mercado por cromo: media de los precios registrados en los últimos 30 días
 * en la moneda del cromo. No consulta los mercados: se actualiza al ver cada cromo.
 */
async function loadMarketValues(userId: string): Promise<CardMarketValue[]> {
  const rows = await prisma.$queryRaw<Array<{ card_id: string; value: string }>>`
    SELECT ph.card_id, AVG(ph.amount)::text AS value
    FROM price_history ph
    JOIN cards c ON c.id = ph.card_id AND ph.currency = c.currency
    WHERE c.user_id = ${userId}::uuid
      AND ph.recorded_at >= ${new Date(Date.now() - MARKET_WINDOW_DAYS * DAY_MS)}
    GROUP BY ph.card_id
  `;
  return rows.map((row) => ({ cardId: row.card_id, value: round2(Number(row.value)) }));
}

export async function getCollectionStatistics(userId: string): Promise<CollectionStatistics> {
  const [bySource, byCollection, marketValues] = await Promise.all([
    prisma.card.groupBy({
      by: ['acquisitionSource'],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.card.groupBy({ by: ['collectionId'], where: { userId }, _count: { _all: true } }),
    loadMarketValues(userId),
  ]);

  const countFor = (source: string) =>
    bySource.find((row) => row.acquisitionSource === source)?._count._all ?? 0;
  const purchased = countFor('purchased');
  const packOpening = countFor('pack_opening');
  const totalCards = purchased + packOpening;

  const collections = await prisma.collection.findMany({
    where: { id: { in: byCollection.map((row) => row.collectionId) } },
  });
  const ownedByCollection = new Map(byCollection.map((row) => [row.collectionId, row._count._all]));
  const collectionsByCompletion = collections
    .map((collection) => {
      const ownedCards = ownedByCollection.get(collection.id) ?? 0;
      return {
        collectionId: collection.id,
        collectionName: collection.name,
        season: collection.season,
        totalCards: collection.totalSequenceNumbers,
        ownedCards,
        completionPercentage: calculateCompletion(ownedCards, collection.totalSequenceNumbers),
      };
    })
    .sort((a, b) => b.completionPercentage - a.completionPercentage);

  const top = [...marketValues].sort((a, b) => b.value - a.value).slice(0, TOP_CARDS_LIMIT);
  const topRows = await prisma.card.findMany({
    where: { id: { in: top.map((entry) => entry.cardId) } },
  });
  const rowById = new Map(topRows.map((row) => [row.id, row]));
  const topValuableCards = top.flatMap(({ cardId, value }) => {
    const row = rowById.get(cardId);
    return row ? [{ card: toCard(row), currentMarketPrice: value }] : [];
  });

  return {
    totalCards,
    cardsByAcquisition: { purchased, packOpening },
    collectionsByCompletion,
    topValuableCards,
    message: totalCards === 0 ? 'Tu colección está vacía' : null,
    marketDataMessage:
      topValuableCards.length === 0 ? 'Los datos de precios de mercado no están disponibles' : null,
  };
}

export async function getInvestmentStatistics(userId: string): Promise<InvestmentStatistics> {
  const [cards, marketValues] = await Promise.all([
    prisma.card.findMany({
      where: { userId },
      select: {
        id: true,
        acquisitionSource: true,
        purchasePrice: true,
        packCost: true,
        currency: true,
      },
    }),
    loadMarketValues(userId),
  ]);

  const totals = new Map<
    string,
    { directPurchases: number; packOpenings: number; cards: number }
  >();
  const costByCard = new Map<string, number>();

  for (const card of cards) {
    const entry = totals.get(card.currency) ?? { directPurchases: 0, packOpenings: 0, cards: 0 };
    const cost =
      card.acquisitionSource === 'purchased'
        ? (card.purchasePrice?.toNumber() ?? 0)
        : (card.packCost?.toNumber() ?? 0);

    if (card.acquisitionSource === 'purchased') entry.directPurchases += cost;
    else entry.packOpenings += cost;
    entry.cards += 1;
    totals.set(card.currency, entry);
    costByCard.set(card.id, cost);
  }

  const byCurrency = [...totals.entries()]
    .sort((a, b) => b[1].cards - a[1].cards)
    .map(([currency, { directPurchases, packOpenings }]) => ({
      currency,
      totalInvestment: round2(directPurchases + packOpenings),
      breakdown: {
        directPurchases: round2(directPurchases),
        packOpenings: round2(packOpenings),
      },
    }));

  const main = byCurrency[0] ?? {
    currency: 'EUR',
    totalInvestment: 0,
    breakdown: { directPurchases: 0, packOpenings: 0 },
  };

  // La rentabilidad solo compara cromos con precio de mercado conocido: contra la
  // inversión total saldría artificialmente negativa.
  const estimatedValue = round2(marketValues.reduce((sum, { value }) => sum + value, 0));
  const pricedCost = marketValues.reduce(
    (sum, { cardId }) => sum + (costByCard.get(cardId) ?? 0),
    0,
  );
  const roi = pricedCost > 0 ? round2(((estimatedValue - pricedCost) / pricedCost) * 100) : null;

  return { ...main, byCurrency, estimatedValue, roi, pricedCards: marketValues.length };
}
