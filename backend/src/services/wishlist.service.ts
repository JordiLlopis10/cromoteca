import { z } from 'zod';
import { Prisma, type WishlistItem } from '../generated/prisma/client';
import { AuthorizationError, DuplicateError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { parseInput, uuidParam } from '../lib/validation';
import { assertValidSequenceNumber, getCollectionOrThrow } from './collection.service';
import { priceAggregator } from './price/price.service';
import { readPriceCache } from './price/priceCache';
import type { AggregatedPrices, PriceResult } from './price/types';

export const WISHLIST_VIEW_LIMIT = 500;

const priorities = ['low', 'medium', 'high'] as const;
const statuses = ['wanted', 'needed'] as const;

export const wishlistCreateSchema = z.object({
  collectionId: uuidParam,
  sequenceNumber: z.coerce
    .number('El número de secuencia es obligatorio')
    .int('El número de secuencia debe ser un entero positivo')
    .positive('El número de secuencia debe ser un entero positivo'),
  priority: z.enum(priorities, 'Prioridad no válida').default('medium'),
  status: z.enum(statuses, 'Estado no válido').default('wanted'),
});

export const wishlistUpdateSchema = z
  .object({
    priority: z.enum(priorities, 'Prioridad no válida').optional(),
    status: z.enum(statuses, 'Estado no válido').optional(),
  })
  .refine((changes) => changes.priority !== undefined || changes.status !== undefined, {
    message: 'Indica la prioridad o el estado',
  });

export const wishlistQuerySchema = z.object({
  priority: z.enum(priorities, 'Prioridad no válida').optional(),
});

export interface WishlistEntry {
  id: string;
  collectionId: string;
  collectionName: string;
  season: number;
  sequenceNumber: number;
  priority: string;
  status: string;
  createdAt: string;
  /** Precio ya conocido. Si falta, se obtiene con GET /api/wishlist/:id/price. */
  marketPrice?: AggregatedPrices;
}

type WishlistRow = WishlistItem & { collection: { name: string; season: number } };

const wishCacheKey = (item: Pick<WishlistItem, 'collectionId' | 'sequenceNumber'>) =>
  `prices:wish:${item.collectionId}:${item.sequenceNumber}`;

/** En el catálogo no consta quién es cada número: se busca por colección y número. */
function wishSearchTerm(row: WishlistRow): string {
  return `${row.collection.name} ${row.collection.season} #${row.sequenceNumber}`;
}

function toEntry(row: WishlistRow, marketPrice?: AggregatedPrices): WishlistEntry {
  return {
    id: row.id,
    collectionId: row.collectionId,
    collectionName: row.collection.name,
    season: row.collection.season,
    sequenceNumber: row.sequenceNumber,
    priority: row.priority,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    marketPrice,
  };
}

export async function addToWishlist(userId: string, rawInput: unknown): Promise<WishlistEntry> {
  const input = parseInput(wishlistCreateSchema, rawInput);
  const collection = await getCollectionOrThrow(input.collectionId);
  assertValidSequenceNumber(collection, input.sequenceNumber);

  const owned = await prisma.card.findFirst({
    where: { userId, collectionId: input.collectionId, sequenceNumber: input.sequenceNumber },
    select: { id: true },
  });
  if (owned) {
    throw new DuplicateError('Ya tienes este cromo en tu colección');
  }

  try {
    const row = await prisma.wishlistItem.create({
      data: { userId, ...input },
      include: { collection: { select: { name: true, season: true } } },
    });
    return toEntry(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new DuplicateError('Este cromo ya está en tu lista de deseos');
    }
    throw error;
  }
}

export async function getWishlist(userId: string, rawQuery: unknown) {
  const { priority } = parseInput(wishlistQuerySchema, rawQuery);
  const where = { userId, ...(priority ? { priority } : {}) };

  const [rows, totalCount] = await Promise.all([
    prisma.wishlistItem.findMany({
      where,
      include: { collection: { select: { name: true, season: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: WISHLIST_VIEW_LIMIT,
    }),
    prisma.wishlistItem.count({ where }),
  ]);

  // Consultar los mercados para 500 cromos no cabe en una petición: aquí solo se usa
  // lo que ya está en caché y el resto lo pide el cliente cromo a cromo.
  const items = await Promise.all(
    rows.map(async (row) => toEntry(row, (await readPriceCache(wishCacheKey(row)))?.prices)),
  );
  return { items, totalCount };
}

async function getOwnedItem(itemId: string, userId: string): Promise<WishlistRow> {
  const row = await prisma.wishlistItem.findUnique({
    where: { id: itemId },
    include: { collection: { select: { name: true, season: true } } },
  });
  if (!row) {
    throw new NotFoundError('Entrada de la lista de deseos no encontrada', { itemId });
  }
  if (row.userId !== userId) {
    throw new AuthorizationError('Esta entrada de la lista de deseos no te pertenece');
  }
  return row;
}

export async function updateWishlistItem(
  itemId: string,
  userId: string,
  rawChanges: unknown,
): Promise<WishlistEntry> {
  const changes = parseInput(wishlistUpdateSchema, rawChanges);
  await getOwnedItem(itemId, userId);
  const row = await prisma.wishlistItem.update({
    where: { id: itemId },
    data: changes,
    include: { collection: { select: { name: true, season: true } } },
  });
  return toEntry(row);
}

export async function removeFromWishlist(itemId: string, userId: string): Promise<void> {
  await getOwnedItem(itemId, userId);
  await prisma.wishlistItem.delete({ where: { id: itemId } });
}

export async function getWishlistItemPrice(itemId: string, userId: string): Promise<PriceResult> {
  const row = await getOwnedItem(itemId, userId);
  return priceAggregator.getPrices({
    cacheKey: wishCacheKey(row),
    searchTerm: wishSearchTerm(row),
    currency: 'EUR',
  });
}
