import { Prisma, type Collection } from '../generated/prisma/client';
import { DuplicateError, NotFoundError, ValidationError } from '../lib/errors';
import { prisma } from '../lib/prisma';

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export interface CollectionInput {
  name: string;
  season: number;
  publisher?: string;
  totalSequenceNumbers?: number;
}

export interface CollectionSummary {
  id: string;
  name: string;
  publisher: string;
  season: number;
  totalCards: number;
  ownedCards: number;
  completionPercentage: number;
}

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

export function summarize(collection: Collection, ownedCards: number): CollectionSummary {
  return {
    id: collection.id,
    name: collection.name,
    publisher: collection.publisher,
    season: collection.season,
    totalCards: collection.totalSequenceNumbers,
    ownedCards,
    completionPercentage: calculateCompletion(ownedCards, collection.totalSequenceNumbers),
  };
}

export async function listCollections(userId: string): Promise<CollectionSummary[]> {
  const [collections, counts] = await Promise.all([
    prisma.collection.findMany({ orderBy: [{ season: 'desc' }, { name: 'asc' }] }),
    prisma.card.groupBy({ by: ['collectionId'], where: { userId }, _count: { _all: true } }),
  ]);
  const ownedByCollection = new Map(counts.map((row) => [row.collectionId, row._count._all]));
  return collections.map((collection) =>
    summarize(collection, ownedByCollection.get(collection.id) ?? 0),
  );
}
