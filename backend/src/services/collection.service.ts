import { Prisma, type Collection } from '../generated/prisma/client';
import { DuplicateError, NotFoundError, ValidationError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { deleteImage, uploadCoverImage } from './image.service';

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export interface CollectionInput {
  name: string;
  season: number;
  publisher?: string;
  totalSequenceNumbers?: number;
}

/** Jugador que se muestra en la portada generada de un álbum sin portada propia. */
export interface FeaturedPlayer {
  playerName: string;
  team: string;
  /** Foto del cromo del usuario, si la subió. */
  imageUrl: string | null;
}

export interface CollectionSummary {
  id: string;
  name: string;
  publisher: string;
  season: number;
  totalCards: number;
  ownedCards: number;
  completionPercentage: number;
  coverUrl: string | null;
  coverThumbnailUrl: string | null;
  featuredPlayers: FeaturedPlayer[];
}

/** Jugadores por álbum para componer la portada generada. */
export const FEATURED_PLAYERS_PER_COLLECTION = 3;

/** (poseídos / total) × 100 con 1 decimal (Req 15.5, 15.6). */
export function calculateCompletion(ownedCards: number, totalCards: number): number {
  if (totalCards <= 0) return 0;
  return Math.min(100, Number(((ownedCards / totalCards) * 100).toFixed(1)));
}

function inferPublisher(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('topps')) return 'Topps';
  if (lower.includes('panini')) return 'Panini';
  return 'Otro';
}

export function findCollection(name: string, season: number): Promise<Collection | null> {
  return prisma.collection.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, season },
  });
}

export async function createCollection(
  input: Required<Pick<CollectionInput, 'name' | 'season' | 'totalSequenceNumbers'>> &
    Pick<CollectionInput, 'publisher'>,
): Promise<Collection> {
  if (await findCollection(input.name, input.season)) {
    throw new DuplicateError('Ya existe una colección con ese nombre y temporada');
  }
  return prisma.collection.create({
    data: {
      name: input.name,
      season: input.season,
      publisher: input.publisher ?? inferPublisher(input.name),
      totalSequenceNumbers: input.totalSequenceNumbers,
    },
  });
}

/**
 * El formulario de cromos trabaja con el nombre de la colección: si aún no está en el
 * catálogo se da de alta con los datos recibidos. El número se valida antes de crearla
 * para que un alta rechazada no deje colecciones huérfanas.
 */
export async function findOrCreateCollection(
  input: CollectionInput,
  sequenceNumber?: number | null,
): Promise<Collection> {
  const existing = await findCollection(input.name, input.season);
  if (existing) {
    assertValidSequenceNumber(existing, sequenceNumber);
    return existing;
  }

  const totalSequenceNumbers = input.totalSequenceNumbers ?? Math.max(sequenceNumber ?? 1, 1);
  assertValidSequenceNumber({ name: input.name, totalSequenceNumbers }, sequenceNumber);

  try {
    return await prisma.collection.create({
      data: {
        name: input.name,
        season: input.season,
        publisher: input.publisher ?? inferPublisher(input.name),
        totalSequenceNumbers,
      },
    });
  } catch (error) {
    // Otra petición la ha creado a la vez: se usa esa.
    const created = isUniqueViolation(error)
      ? await findCollection(input.name, input.season)
      : null;
    if (!created) throw error;
    assertValidSequenceNumber(created, sequenceNumber);
    return created;
  }
}

export function assertValidSequenceNumber(
  collection: Pick<Collection, 'name' | 'totalSequenceNumbers'>,
  sequenceNumber: number | null | undefined,
): void {
  if (sequenceNumber != null && sequenceNumber > collection.totalSequenceNumbers) {
    throw new ValidationError(
      `El número de secuencia supera el total de la colección (${collection.totalSequenceNumbers})`,
      {
        sequenceNumber: `La colección ${collection.name} tiene ${collection.totalSequenceNumbers} cromos`,
      },
    );
  }
}

export async function getCollectionOrThrow(collectionId: string): Promise<Collection> {
  const collection = await prisma.collection.findUnique({ where: { id: collectionId } });
  if (!collection) {
    throw new NotFoundError('Colección no encontrada', { collectionId });
  }
  return collection;
}

export function summarize(
  collection: Collection,
  ownedCards: number,
  featuredPlayers: FeaturedPlayer[] = [],
): CollectionSummary {
  return {
    id: collection.id,
    name: collection.name,
    publisher: collection.publisher,
    season: collection.season,
    totalCards: collection.totalSequenceNumbers,
    ownedCards,
    completionPercentage: calculateCompletion(ownedCards, collection.totalSequenceNumbers),
    coverUrl: collection.coverImageUrl,
    coverThumbnailUrl: collection.coverThumbnailUrl,
    featuredPlayers,
  };
}

interface FeaturedRow {
  collection_id: string;
  player_name: string;
  team: string;
  image_url: string | null;
}

/**
 * Hasta 3 jugadores distintos por colección, de los números más bajos que tenga el
 * usuario. Si hay varios cromos del mismo jugador se prefiere el que tiene foto.
 */
async function featuredPlayersByCollection(
  userId: string,
  collectionId?: string,
): Promise<Map<string, FeaturedPlayer[]>> {
  const onlyCollection = collectionId
    ? Prisma.sql`AND collection_id = ${collectionId}::uuid`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<FeaturedRow[]>`
    WITH players AS (
      SELECT DISTINCT ON (collection_id, player_name)
        collection_id, player_name, team,
        COALESCE(preview_url, thumbnail_url) AS image_url,
        sequence_number
      FROM cards
      WHERE user_id = ${userId}::uuid ${onlyCollection}
      ORDER BY collection_id, player_name,
        COALESCE(preview_url, thumbnail_url) IS NULL, sequence_number NULLS LAST
    ), ranked AS (
      SELECT *, row_number() OVER (
        PARTITION BY collection_id ORDER BY sequence_number NULLS LAST, player_name
      ) AS position
      FROM players
    )
    SELECT collection_id, player_name, team, image_url
    FROM ranked
    WHERE position <= ${FEATURED_PLAYERS_PER_COLLECTION}
    ORDER BY collection_id, position`;

  const byCollection = new Map<string, FeaturedPlayer[]>();
  for (const row of rows) {
    const list = byCollection.get(row.collection_id) ?? [];
    list.push({ playerName: row.player_name, team: row.team, imageUrl: row.image_url });
    byCollection.set(row.collection_id, list);
  }
  return byCollection;
}

export async function listCollections(userId: string): Promise<CollectionSummary[]> {
  const [collections, counts, featured] = await Promise.all([
    prisma.collection.findMany({ orderBy: [{ season: 'desc' }, { name: 'asc' }] }),
    prisma.card.groupBy({ by: ['collectionId'], where: { userId }, _count: { _all: true } }),
    featuredPlayersByCollection(userId),
  ]);
  const ownedByCollection = new Map(counts.map((row) => [row.collectionId, row._count._all]));
  return collections.map((collection) =>
    summarize(
      collection,
      ownedByCollection.get(collection.id) ?? 0,
      featured.get(collection.id) ?? [],
    ),
  );
}

export async function getCollectionSummary(
  userId: string,
  collectionId: string,
): Promise<CollectionSummary> {
  const collection = await getCollectionOrThrow(collectionId);
  const [ownedCards, featured] = await Promise.all([
    prisma.card.count({ where: { userId, collectionId } }),
    featuredPlayersByCollection(userId, collectionId),
  ]);
  return summarize(collection, ownedCards, featured.get(collectionId) ?? []);
}

/**
 * La portada es del catálogo común, como el resto de datos de la colección: cualquier
 * usuario puede cambiarla y la ven todos.
 */
export async function setCollectionCover(collectionId: string, image: Buffer): Promise<void> {
  const current = await getCollectionOrThrow(collectionId);
  const urls = await uploadCoverImage(image, collectionId);
  try {
    await prisma.collection.update({
      where: { id: collectionId },
      data: { coverImageUrl: urls.cover, coverThumbnailUrl: urls.thumbnail },
    });
  } catch (error) {
    await deleteImage([urls.cover, urls.thumbnail]);
    throw error;
  }
  await deleteImage([current.coverImageUrl, current.coverThumbnailUrl]);
}

export async function removeCollectionCover(collectionId: string): Promise<void> {
  const current = await getCollectionOrThrow(collectionId);
  await prisma.collection.update({
    where: { id: collectionId },
    data: { coverImageUrl: null, coverThumbnailUrl: null },
  });
  await deleteImage([current.coverImageUrl, current.coverThumbnailUrl]);
}
