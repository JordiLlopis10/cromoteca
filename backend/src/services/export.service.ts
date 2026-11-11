import type { Card } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';

export const CSV_HEADER = 'player,team,season,collection,acquisition_source,price,currency';
export const STREAMING_THRESHOLD = 10_000;
const BATCH_SIZE = 1_000;

// `id` desempata para que el orden sea estable entre los lotes del streaming.
const EXPORT_ORDER = [
  { collectionName: 'asc' },
  { season: 'desc' },
  { playerName: 'asc' },
  { id: 'asc' },
] as const;

export function escapeCSV(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

type ExportableCard = Pick<
  Card,
  | 'playerName'
  | 'team'
  | 'season'
  | 'collectionName'
  | 'acquisitionSource'
  | 'purchasePrice'
  | 'packCost'
  | 'currency'
>;

export function toCSVRow(card: ExportableCard): string {
  const price = card.acquisitionSource === 'purchased' ? card.purchasePrice : card.packCost;
  return [
    escapeCSV(card.playerName),
    escapeCSV(card.team),
    card.season,
    escapeCSV(card.collectionName),
    card.acquisitionSource,
    Number(price ?? 0).toFixed(2),
    card.currency,
  ].join(',');
}

export function buildCSVContent(cards: ExportableCard[]): string {
  return [CSV_HEADER, ...cards.map(toCSVRow)].join('\n') + '\n';
}

/** collection_export_YYYYMMDD_HHMMSS.csv en UTC (Req 14.4). */
export function buildExportFilename(date: Date = new Date()): string {
  const [day = '', time = ''] = date.toISOString().split('T');
  const stamp = `${day.replace(/-/g, '')}_${time.slice(0, 8).replace(/:/g, '')}`;
  return `collection_export_${stamp}.csv`;
}

export function countUserCards(userId: string): Promise<number> {
  return prisma.card.count({ where: { userId } });
}

export async function generateCSV(userId: string): Promise<string> {
  const cards = await prisma.card.findMany({
    where: { userId },
    orderBy: [...EXPORT_ORDER],
  });
  return buildCSVContent(cards);
}

/** Para colecciones muy grandes: genera el CSV por lotes sin cargarlo entero en memoria. */
export async function* generateCSVStream(userId: string): AsyncGenerator<string> {
  yield `${CSV_HEADER}\n`;

  for (let offset = 0; ; offset += BATCH_SIZE) {
    const cards = await prisma.card.findMany({
      where: { userId },
      orderBy: [...EXPORT_ORDER],
      skip: offset,
      take: BATCH_SIZE,
    });
    if (cards.length === 0) return;

    yield cards.map((card) => `${toCSVRow(card)}\n`).join('');
    if (cards.length < BATCH_SIZE) return;
  }
}
