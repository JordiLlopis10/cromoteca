import { ValidationError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { toCard, type Card } from './card.service';
import { getCollectionOrThrow, summarize, type CollectionSummary } from './collection.service';

export const CARDS_PER_PAGE = 9;

export interface AlbumSlot {
  sequenceNumber: number;
  card?: Card;
  isEmpty: boolean;
  wishlistEntry?: {
    id: string;
    priority: string;
    status: string;
    addedAt: string;
  };
}

export interface AlbumPage {
  slots: AlbumSlot[];
  currentPage: number;
  totalPages: number;
  collectionInfo: CollectionSummary;
}

export function pageRange(page: number, totalCards: number) {
  const startSequence = (page - 1) * CARDS_PER_PAGE + 1;
  return { startSequence, endSequence: Math.min(startSequence + CARDS_PER_PAGE - 1, totalCards) };
}

export async function getCollectionInfo(
  userId: string,
  collectionId: string,
): Promise<CollectionSummary> {
  const collection = await getCollectionOrThrow(collectionId);
  const ownedCards = await prisma.card.count({ where: { userId, collectionId } });
  return summarize(collection, ownedCards);
}

export async function getAlbumPage(
  userId: string,
  collectionId: string,
  page: number,
): Promise<AlbumPage> {
  const collectionInfo = await getCollectionInfo(userId, collectionId);
  const totalPages = Math.ceil(collectionInfo.totalCards / CARDS_PER_PAGE);

  if (page < 1 || page > totalPages) {
    throw new ValidationError(`Página inválida: debe estar entre 1 y ${totalPages}`);
  }

  const { startSequence, endSequence } = pageRange(page, collectionInfo.totalCards);
  const inPage = { gte: startSequence, lte: endSequence };

  const [ownedCards, wishlistEntries] = await Promise.all([
    prisma.card.findMany({ where: { userId, collectionId, sequenceNumber: inPage } }),
    prisma.wishlistItem.findMany({ where: { userId, collectionId, sequenceNumber: inPage } }),
  ]);

  const cardBySequence = new Map(ownedCards.map((card) => [card.sequenceNumber, card]));
  const wishBySequence = new Map(wishlistEntries.map((item) => [item.sequenceNumber, item]));

  const slots: AlbumSlot[] = [];
  for (let sequenceNumber = startSequence; sequenceNumber <= endSequence; sequenceNumber += 1) {
    const card = cardBySequence.get(sequenceNumber);
    const wish = wishBySequence.get(sequenceNumber);
    slots.push({
      sequenceNumber,
      card: card ? toCard(card) : undefined,
      isEmpty: !card,
      wishlistEntry: wish
        ? {
            id: wish.id,
            priority: wish.priority,
            status: wish.status,
            addedAt: wish.createdAt.toISOString(),
          }
        : undefined,
    });
  }

  return { slots, currentPage: page, totalPages, collectionInfo };
}
