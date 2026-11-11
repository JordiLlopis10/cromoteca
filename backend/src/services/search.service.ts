import { z } from 'zod';
import type { Prisma } from '../generated/prisma/client';
import { withTimeout } from '../lib/async';
import { TimeoutError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { emptyToUndefined, parseInput } from '../lib/validation';
import { acquisitionSources } from '../schemas/card.schemas';
import { containsInsensitive, toCard, type Card } from './card.service';

export const SEARCH_LIMIT = 100;
export const SEARCH_TIMEOUT_MS = 2_000;
export const NO_RESULTS_MESSAGE = 'Ningún cromo coincide con tus criterios de búsqueda';

const MIN_CHARS_MESSAGE = 'Introduce al menos 2 caracteres para buscar';

const partialText = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(2, MIN_CHARS_MESSAGE).max(100).optional(),
);

export const searchFiltersSchema = z.object({
  playerName: partialText,
  team: partialText,
  season: z.preprocess(emptyToUndefined, z.coerce.number().int().optional()),
  collectionName: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  acquisitionSource: z.preprocess(emptyToUndefined, z.enum(acquisitionSources).optional()),
});

export type SearchFilters = z.output<typeof searchFiltersSchema>;

export interface SearchResult {
  cards: Card[];
  totalCount: number;
  hasMore: boolean;
  executionTime: number;
  message: string | null;
}

export function buildSearchQuery(userId: string, filters: SearchFilters): Prisma.CardWhereInput {
  return {
    userId,
    ...(filters.playerName ? { playerName: containsInsensitive(filters.playerName) } : {}),
    ...(filters.team ? { team: containsInsensitive(filters.team) } : {}),
    ...(filters.season ? { season: filters.season } : {}),
    ...(filters.collectionName
      ? { collectionName: { equals: filters.collectionName, mode: 'insensitive' } }
      : {}),
    ...(filters.acquisitionSource ? { acquisitionSource: filters.acquisitionSource } : {}),
  };
}

export async function searchCards(
  userId: string,
  rawFilters: unknown,
  timeoutMs: number = SEARCH_TIMEOUT_MS,
): Promise<SearchResult> {
  const filters = parseInput(searchFiltersSchema, rawFilters);
  const where = buildSearchQuery(userId, filters);
  const startedAt = performance.now();

  const [rows, totalCount] = await withTimeout(
    Promise.all([
      prisma.card.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: SEARCH_LIMIT,
      }),
      prisma.card.count({ where }),
    ]),
    timeoutMs,
    () => new TimeoutError('La búsqueda ha superado el tiempo de espera. Inténtalo de nuevo.'),
  );

  return {
    cards: rows.map(toCard),
    totalCount,
    hasMore: totalCount > SEARCH_LIMIT,
    executionTime: Math.round(performance.now() - startedAt),
    message: totalCount === 0 ? NO_RESULTS_MESSAGE : null,
  };
}
