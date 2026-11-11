import { z } from 'zod';
import type { AcquisitionSource, Card, CollectionSummary } from '@/types';
import { parseDecimal } from '@/utils/format';

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MIN_PRICE = 0.01;
const MAX_PRICE = 999_999.99;

export interface CardFormValues {
  playerName: string;
  team: string;
  season: string;
  collectionName: string;
  sequenceNumber: string;
  acquisitionSource: AcquisitionSource;
  purchasePrice: string;
  packCost: string;
  currency: string;
  publisher: string;
  totalSequenceNumbers: string;
}

export interface CardPayload {
  playerName: string;
  team: string;
  season: number;
  collectionName: string;
  acquisitionSource: AcquisitionSource;
  currency: string;
  sequenceNumber: number | null;
  purchasePrice?: number;
  packCost?: number;
  publisher?: string;
  totalSequenceNumbers?: number;
}

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} no puede superar los ${max} caracteres`)
    .refine((value) => !/[<>]/.test(value), `${label} contiene caracteres no permitidos`);

const isValidPrice = (value: string) => {
  const amount = parseDecimal(value);
  return Number.isFinite(amount) && amount >= MIN_PRICE && amount <= MAX_PRICE;
};

const isPositiveInteger = (value: string) => /^[1-9]\d*$/.test(value.trim());

export function findCollection(
  collections: CollectionSummary[],
  name: string,
  season: string,
): CollectionSummary | undefined {
  const normalized = name.trim().toLowerCase();
  return collections.find(
    (collection) =>
      collection.name.toLowerCase() === normalized && String(collection.season) === season.trim(),
  );
}

/** El editor y el total solo se piden cuando la colección aún no está en el catálogo. */
export function buildCardSchema(collections: CollectionSummary[]) {
  return z
    .object({
      playerName: requiredText('El nombre del jugador', 100),
      team: requiredText('El equipo', 50),
      season: z
        .string()
        .trim()
        .regex(/^(19|20)\d{2}$|^2100$/, 'La temporada debe ser un año de 4 dígitos'),
      collectionName: requiredText('El nombre de la colección', 100),
      sequenceNumber: z
        .string()
        .refine(
          (value) => value.trim() === '' || isPositiveInteger(value),
          'Debe ser un número entero positivo',
        ),
      acquisitionSource: z.enum(['purchased', 'pack_opening']),
      purchasePrice: z.string(),
      packCost: z.string(),
      currency: z.string().regex(/^[A-Z]{3}$/, 'Moneda no válida'),
      publisher: z.string().trim().max(50),
      totalSequenceNumbers: z.string(),
    })
    .superRefine((values, context) => {
      const addIssue = (field: keyof CardFormValues, message: string) =>
        context.addIssue({ code: 'custom', path: [field], message });

      if (values.acquisitionSource === 'purchased' && !isValidPrice(values.purchasePrice)) {
        addIssue('purchasePrice', 'Indica un precio entre 0,01 y 999.999,99');
      }
      if (
        values.acquisitionSource === 'pack_opening' &&
        values.packCost.trim() !== '' &&
        !isValidPrice(values.packCost)
      ) {
        addIssue('packCost', 'Indica un coste entre 0,01 y 999.999,99');
      }
      if (!findCollection(collections, values.collectionName, values.season)) {
        if (!values.publisher) addIssue('publisher', 'Indica la editorial');
        if (!isPositiveInteger(values.totalSequenceNumbers)) {
          addIssue('totalSequenceNumbers', 'Indica cuántos cromos tiene la colección');
        }
      }
    });
}

export function emptyFormValues(): CardFormValues {
  return {
    playerName: '',
    team: '',
    season: String(new Date().getFullYear()),
    collectionName: '',
    sequenceNumber: '',
    acquisitionSource: 'pack_opening',
    purchasePrice: '',
    packCost: '',
    currency: 'EUR',
    publisher: '',
    totalSequenceNumbers: '',
  };
}

export function toFormValues(card: Card): CardFormValues {
  return {
    ...emptyFormValues(),
    playerName: card.playerName,
    team: card.team,
    season: String(card.season),
    collectionName: card.collectionName,
    sequenceNumber: card.sequenceNumber === null ? '' : String(card.sequenceNumber),
    acquisitionSource: card.acquisitionSource,
    purchasePrice: card.purchasePrice === null ? '' : String(card.purchasePrice),
    packCost: card.packCost ? String(card.packCost) : '',
    currency: card.currency,
  };
}

export function toCardPayload(values: CardFormValues): CardPayload {
  const purchased = values.acquisitionSource === 'purchased';
  const packCost = values.packCost.trim();
  const sequenceNumber = values.sequenceNumber.trim();
  const total = values.totalSequenceNumbers.trim();

  return {
    playerName: values.playerName.trim(),
    team: values.team.trim(),
    season: Number(values.season),
    collectionName: values.collectionName.trim(),
    acquisitionSource: values.acquisitionSource,
    currency: values.currency,
    sequenceNumber: sequenceNumber ? Number(sequenceNumber) : null,
    ...(purchased ? { purchasePrice: parseDecimal(values.purchasePrice) } : {}),
    ...(!purchased && packCost ? { packCost: parseDecimal(packCost) } : {}),
    ...(values.publisher ? { publisher: values.publisher } : {}),
    ...(total ? { totalSequenceNumbers: Number(total) } : {}),
  };
}

export function imageProblem(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Formato no compatible. Formatos admitidos: JPEG, PNG y WEBP';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'La imagen supera el límite de 10 MB';
  }
  return null;
}
