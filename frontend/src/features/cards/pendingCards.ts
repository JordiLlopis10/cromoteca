import { useSyncExternalStore } from 'react';
import type { CardPayload } from './cardFormSchema';

/**
 * Cromos que no se pudieron guardar en el servidor (Req 8.6). Se conservan en este
 * navegador, por usuario, hasta la siguiente conexión correcta. Las imágenes no caben
 * en localStorage: si había una, habrá que volver a añadirla.
 */
export interface PendingCard {
  id: string;
  payload: CardPayload;
  hadImage: boolean;
  savedAt: string;
}

const NONE: PendingCard[] = [];
const listeners = new Set<() => void>();
const snapshots = new Map<string, PendingCard[]>();

const storageKey = (userId: string) => `cromoteca.pendingCards.${userId}`;

function read(userId: string): PendingCard[] {
  try {
    const stored = localStorage.getItem(storageKey(userId));
    return stored ? (JSON.parse(stored) as PendingCard[]) : NONE;
  } catch {
    return NONE;
  }
}

function write(userId: string, cards: PendingCard[]): void {
  if (cards.length > 0) {
    localStorage.setItem(storageKey(userId), JSON.stringify(cards));
  } else {
    localStorage.removeItem(storageKey(userId));
  }
  snapshots.set(userId, cards);
  listeners.forEach((listener) => listener());
}

function getSnapshot(userId: string): PendingCard[] {
  const cached = snapshots.get(userId);
  if (cached) return cached;
  const cards = read(userId);
  snapshots.set(userId, cards);
  return cards;
}

export function addPendingCard(userId: string, payload: CardPayload, hadImage: boolean): void {
  write(userId, [
    ...getSnapshot(userId),
    { id: crypto.randomUUID(), payload, hadImage, savedAt: new Date().toISOString() },
  ]);
}

export function removePendingCard(userId: string, id: string): void {
  write(
    userId,
    getSnapshot(userId).filter((card) => card.id !== id),
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePendingCards(userId: string | undefined): PendingCard[] {
  return useSyncExternalStore(subscribe, () => (userId ? getSnapshot(userId) : NONE));
}
