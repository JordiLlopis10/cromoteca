import { randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { Prisma, type Card as CardRow, type Collection } from '../generated/prisma/client';
import { retryOperation } from '../lib/async';
import {
  AppError,
  AuthorizationError,
  DatabaseError,
  DuplicateError,
  NotFoundError,
} from '../lib/errors';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { parseInput } from '../lib/validation';
import {
  cardInputSchema,
  type CardInput,
  type CardListQuery,
  type GroupingCategory,
} from '../schemas/card.schemas';
import {
  assertValidSequenceNumber,
  findOrCreateCollection,
  getCollectionOrThrow,
} from './collection.service';
import { deleteImage, uploadImage, validateImage, type ImageUrls } from './image.service';
import { prefetchPlayerPhoto } from './player-photo.service';
import { invalidatePriceCache } from './price/priceCache';

const PERSISTENCE_RETRIES = 3;

export interface Card {
  id: string;
  userId: string;
  playerName: string;
  team: string;
  season: number;
  collectionName: string;
  collectionId: string;
  acquisitionSource: string;
  purchasePrice: number | null;
  packCost: number | null;
  currency: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  optimizedUrl: string | null;
  previewUrl: string | null;
  sequenceNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CardGroup {
  key: string;
  label: string;
  count: number;
  cards: Card[];
}

const DUPLICATE_MESSAGE = 'Este cromo ya existe en tu colección';

export function toCard(row: CardRow): Card {
  return {
    id: row.id,
    userId: row.userId,
    playerName: row.playerName,
    team: row.team,
    season: row.season,
    collectionName: row.collectionName,
    collectionId: row.collectionId,
    acquisitionSource: row.acquisitionSource,
    purchasePrice: row.purchasePrice === null ? null : row.purchasePrice.toNumber(),
    packCost: row.packCost === null ? null : row.packCost.toNumber(),
    currency: row.currency,
    imageUrl: row.imageUrl,
    thumbnailUrl: row.thumbnailUrl,
    optimizedUrl: row.optimizedUrl,
    previewUrl: row.previewUrl,
    sequenceNumber: row.sequenceNumber,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/** Solo se reintenta lo transitorio: un duplicado o un dato inválido no va a cambiar. */
function isTransientDatabaseError(error: unknown): boolean {
  if (error instanceof AppError || isUniqueViolation(error)) return false;
  return !(error instanceof Prisma.PrismaClientValidationError);
}

/** Escritura con el plazo de 1 s y los reintentos de Req 8.1 y 8.4. */
async function persist<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  try {
    return await retryOperation(
      () =>
        prisma.$transaction(operation, {
          maxWait: env.DB_WRITE_TIMEOUT_MS,
          timeout: env.DB_WRITE_TIMEOUT_MS,
        }),
      {
        retries: PERSISTENCE_RETRIES,
        delayMs: env.DB_RETRY_DELAY_MS,
        shouldRetry: isTransientDatabaseError,
      },
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new DuplicateError(DUPLICATE_MESSAGE);
    }
    if (error instanceof AppError) {
      throw error;
    }
    logger.error('No se pudieron guardar los datos del cromo', { error: String(error) });
    throw new DatabaseError('No se han podido guardar los datos del cromo', {
      operation: 'write',
      table: 'cards',
    });
  }
}

/**
 * Dos cromos son el mismo si coinciden en colección y número, o si coinciden en
 * jugador, equipo y temporada y alguno de los dos no tiene número que los distinga.
 */
async function assertNotDuplicate(
  userId: string,
  collectionId: string,
  card: Pick<CardInput, 'playerName' | 'team' | 'season' | 'sequenceNumber'>,
  excludeCardId?: string,
): Promise<void> {
  const sameIdentity = {
    playerName: { equals: card.playerName, mode: 'insensitive' as const },
    team: { equals: card.team, mode: 'insensitive' as const },
    season: card.season,
  };
  const candidates =
    card.sequenceNumber === undefined
      ? [sameIdentity]
      : [{ sequenceNumber: card.sequenceNumber }, { ...sameIdentity, sequenceNumber: null }];

  const duplicate = await prisma.card.findFirst({
    where: {
      userId,
      collectionId,
      OR: candidates,
      ...(excludeCardId ? { id: { not: excludeCardId } } : {}),
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new DuplicateError(DUPLICATE_MESSAGE, { cardId: duplicate.id });
  }
}

function acquisitionData(input: CardInput) {
  return input.acquisitionSource === 'purchased'
    ? { purchasePrice: input.purchasePrice ?? null, packCost: null }
    : { purchasePrice: null, packCost: input.packCost ?? 0 };
}

function removeFromWishlist(
  tx: Prisma.TransactionClient,
  userId: string,
  collectionId: string,
  sequenceNumber: number | undefined,
) {
  if (sequenceNumber === undefined) return Promise.resolve({ count: 0 });
  return tx.wishlistItem.deleteMany({ where: { userId, collectionId, sequenceNumber } });
}

export async function createCard(userId: string, rawInput: unknown, image?: Buffer): Promise<Card> {
  const input = parseInput(cardInputSchema, rawInput);
  if (image) {
    await validateImage(image);
  }

  const collection = await findOrCreateCollection(
    {
      name: input.collectionName,
      season: input.season,
      publisher: input.publisher,
      totalSequenceNumbers: input.totalSequenceNumbers,
    },
    input.sequenceNumber,
  );
  await assertNotDuplicate(userId, collection.id, input);

  const cardId = randomUUID();
  const urls: ImageUrls | null = image ? await uploadImage(image, { userId, cardId }) : null;

  try {
    const row = await persist(async (tx) => {
      const created = await tx.card.create({
        data: {
          id: cardId,
          userId,
          collectionId: collection.id,
          playerName: input.playerName,
          team: input.team,
          season: input.season,
          collectionName: collection.name,
          acquisitionSource: input.acquisitionSource,
          ...acquisitionData(input),
          currency: input.currency,
          sequenceNumber: input.sequenceNumber ?? null,
          imageUrl: urls?.original ?? null,
          thumbnailUrl: urls?.thumbnail ?? null,
          optimizedUrl: urls?.optimized ?? null,
          previewUrl: urls?.preview ?? null,
        },
      });
      // Un cromo adquirido deja de estar en la lista de deseos (Req 12.3).
      await removeFromWishlist(tx, userId, collection.id, input.sequenceNumber);
      return created;
    });
    prefetchPlayerPhoto(row.playerName, row.team);
    return toCard(row);
  } catch (error) {
    if (urls) {
      await deleteImage(Object.values(urls));
    }
    throw error;
  }
}

const imageUrlsOf = (row: CardRow) => [
  row.imageUrl,
  row.thumbnailUrl,
  row.optimizedUrl,
  row.previewUrl,
];

async function getOwnedCardRow(cardId: string, userId: string): Promise<CardRow> {
  const row = await prisma.card.findUnique({ where: { id: cardId } });
  if (!row) {
    throw new NotFoundError('Cromo no encontrado', { cardId });
  }
  if (row.userId !== userId) {
    throw new AuthorizationError('Este cromo no te pertenece');
  }
  return row;
}

export async function getCard(cardId: string, userId: string): Promise<Card> {
  return toCard(await getOwnedCardRow(cardId, userId));
}

/** El cuerpo puede ser parcial: se valida el resultado de aplicarlo al cromo actual. */
export async function updateCard(
  cardId: string,
  userId: string,
  rawChanges: unknown,
): Promise<Card> {
  const current = await getOwnedCardRow(cardId, userId);
  const changes = (rawChanges ?? {}) as Record<string, unknown>;

  const input = parseInput(cardInputSchema, {
    playerName: current.playerName,
    team: current.team,
    season: current.season,
    collectionName: current.collectionName,
    acquisitionSource: current.acquisitionSource,
    purchasePrice: current.purchasePrice?.toNumber(),
    packCost: current.packCost?.toNumber() || undefined,
    currency: current.currency,
    sequenceNumber: current.sequenceNumber ?? undefined,
    ...changes,
  });

  const sameCollection =
    input.collectionName.toLowerCase() === current.collectionName.toLowerCase() &&
    input.season === current.season;
  let collection: Collection;
  if (sameCollection) {
    collection = await getCollectionOrThrow(current.collectionId);
    assertValidSequenceNumber(collection, input.sequenceNumber);
  } else {
    collection = await findOrCreateCollection(
      {
        name: input.collectionName,
        season: input.season,
        publisher: input.publisher,
        totalSequenceNumbers: input.totalSequenceNumbers,
      },
      input.sequenceNumber,
    );
  }

  await assertNotDuplicate(userId, collection.id, input, cardId);

  const row = await persist(async (tx) => {
    const updated = await tx.card.update({
      where: { id: cardId },
      data: {
        collectionId: collection.id,
        playerName: input.playerName,
        team: input.team,
        season: input.season,
        collectionName: collection.name,
        acquisitionSource: input.acquisitionSource,
        ...acquisitionData(input),
        currency: input.currency,
        sequenceNumber: input.sequenceNumber ?? null,
      },
    });
    await removeFromWishlist(tx, userId, collection.id, input.sequenceNumber);
    return updated;
  });

  // Los precios guardados se buscaron con los datos anteriores del cromo.
  await invalidatePriceCache(cardId);
  if (row.playerName !== current.playerName) {
    prefetchPlayerPhoto(row.playerName, row.team);
  }
  return toCard(row);
}

export async function replaceCardImage(
  cardId: string,
  userId: string,
  image: Buffer,
): Promise<Card> {
  const current = await getOwnedCardRow(cardId, userId);
  const urls = await uploadImage(image, { userId, cardId });

  const row = await persist((tx) =>
    tx.card.update({
      where: { id: cardId },
      data: {
        imageUrl: urls.original,
        thumbnailUrl: urls.thumbnail,
        optimizedUrl: urls.optimized,
        previewUrl: urls.preview,
      },
    }),
  );

  await deleteImage(imageUrlsOf(current));
  return toCard(row);
}

export async function deleteCard(cardId: string, userId: string): Promise<void> {
  const current = await getOwnedCardRow(cardId, userId);
  await persist((tx) => tx.card.delete({ where: { id: cardId } }));
  await deleteImage(imageUrlsOf(current));
  await invalidatePriceCache(cardId);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function containsInsensitive(value: string) {
  return { contains: escapeLike(value), mode: 'insensitive' as const };
}

export async function listCards(userId: string, query: CardListQuery) {
  const where: Prisma.CardWhereInput = {
    userId,
    ...(query.collectionId ? { collectionId: query.collectionId } : {}),
    ...(query.season ? { season: query.season } : {}),
    ...(query.player ? { playerName: containsInsensitive(query.player) } : {}),
    ...(query.team ? { team: containsInsensitive(query.team) } : {}),
  };
  // Dentro de una colección manda el orden del álbum (tarea 6.6).
  const orderBy: Prisma.CardOrderByWithRelationInput[] = query.collectionId
    ? [{ sequenceNumber: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }]
    : [{ createdAt: 'desc' }, { id: 'asc' }];

  const [rows, totalCount] = await Promise.all([
    prisma.card.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.card.count({ where }),
  ]);

  return {
    cards: rows.map(toCard),
    pagination: {
      currentPage: query.page,
      totalPages: Math.max(1, Math.ceil(totalCount / query.limit)),
      totalCount,
    },
  };
}

function groupValue(row: CardRow, category: GroupingCategory): { key: string; label: string } {
  switch (category) {
    case 'season':
      return { key: String(row.season), label: String(row.season) };
    case 'collection':
      return { key: row.collectionId, label: `${row.collectionName} (${row.season})` };
    case 'player':
      return { key: row.playerName.toLowerCase(), label: row.playerName };
    case 'team':
      return { key: row.team.toLowerCase(), label: row.team };
  }
}

/** Grupos que deben aparecer aunque estén vacíos: valores conocidos por el catálogo (Req 7.9). */
async function emptyGroups(category: GroupingCategory) {
  if (category !== 'collection' && category !== 'season') return [];
  const collections = await prisma.collection.findMany();
  return collections.map((collection) =>
    category === 'collection'
      ? { key: collection.id, label: `${collection.name} (${collection.season})` }
      : { key: String(collection.season), label: String(collection.season) },
  );
}

export async function groupCards(userId: string, category: GroupingCategory): Promise<CardGroup[]> {
  const [rows, known] = await Promise.all([
    prisma.card.findMany({ where: { userId }, orderBy: { playerName: 'asc' } }),
    emptyGroups(category),
  ]);

  const groups = new Map<string, CardGroup>();
  for (const { key, label } of known) {
    groups.set(key, { key, label, count: 0, cards: [] });
  }
  for (const row of rows) {
    const { key, label } = groupValue(row, category);
    const group = groups.get(key) ?? { key, label, count: 0, cards: [] };
    group.cards.push(toCard(row));
    group.count += 1;
    groups.set(key, group);
  }

  const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
  for (const group of groups.values()) {
    group.cards.sort((a, b) => collator.compare(a.playerName, b.playerName));
  }
  return [...groups.values()].sort((a, b) =>
    category === 'season' ? b.label.localeCompare(a.label) : collator.compare(a.label, b.label),
  );
}
