import type { AcquisitionSource, Card, PriceData, WishlistPriority, WishlistStatus } from '@/types';

export function formatMoney(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency }).format(amount);
}

export function formatPercentage(value: number): string {
  return `${new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} %`;
}

export function formatDate(value: string | number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
}

export function formatShortDate(value: string | number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(value));
}

export const acquisitionLabels: Record<AcquisitionSource, string> = {
  purchased: 'Comprado',
  pack_opening: 'Apertura de sobre',
};

export const priorityLabels: Record<WishlistPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

export const statusLabels: Record<WishlistStatus, string> = {
  wanted: 'Deseado',
  needed: 'Necesitado',
};

export const sourceLabels: Record<PriceData['source'], string> = {
  ebay: 'eBay',
  wallapop: 'Wallapop',
  vinted: 'Vinted',
  mock: 'Simulado',
};

export function cardCost(card: Card): number {
  return (card.acquisitionSource === 'purchased' ? card.purchasePrice : card.packCost) ?? 0;
}

/** Acepta la coma decimal que se usa en España. */
export function parseDecimal(value: string): number {
  return Number(value.trim().replace(',', '.'));
}
