import { z } from 'zod';
import { emptyToUndefined } from '../lib/validation';

const MIN_PRICE = 0.01;
const MAX_PRICE = 999_999.99;

const text = (label: string, max: number) =>
  z
    .string(`${label} es obligatorio`)
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} no puede superar los ${max} caracteres`)
    .refine((value) => !/[<>]/.test(value), `${label} contiene caracteres no permitidos`);

const money = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number(`${label} debe ser un número`)
      .min(MIN_PRICE, `${label} debe estar entre 0.01 y 999999.99`)
      .max(MAX_PRICE, `${label} debe estar entre 0.01 y 999999.99`)
      .optional(),
  );

const optionalPositiveInt = (message: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number(message).int(message).positive(message).optional(),
  );

const seasonField = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number('La temporada es obligatoria')
    .int('La temporada debe ser un año de 4 dígitos')
    .min(1900, 'La temporada debe ser un año de 4 dígitos')
    .max(2100, 'La temporada debe ser un año de 4 dígitos'),
);

export const acquisitionSources = ['purchased', 'pack_opening'] as const;

const cardFields = z.object({
  playerName: text('El nombre del jugador', 100),
  team: text('El equipo', 50),
  season: seasonField,
  collectionName: text('El nombre de la colección', 100),
  acquisitionSource: z.enum(
    acquisitionSources,
    'La fuente de adquisición debe ser "purchased" o "pack_opening"',
  ),
  purchasePrice: money('El precio de compra'),
  packCost: money('El coste del sobre'),
  currency: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^[A-Z]{3}$/, 'La moneda debe ser un código ISO 4217')
      .default('EUR'),
  ),
  sequenceNumber: optionalPositiveInt('El número de secuencia debe ser un entero positivo'),
  // Solo se usan si la colección aún no existe en el catálogo.
  publisher: z.preprocess(emptyToUndefined, text('La editorial', 50).optional()),
  totalSequenceNumbers: optionalPositiveInt('El total de cromos debe ser un entero positivo'),
});

export const cardInputSchema = cardFields.refine(
  (card) => card.acquisitionSource !== 'purchased' || card.purchasePrice !== undefined,
  {
    path: ['purchasePrice'],
    message: 'El precio de compra es obligatorio para un cromo comprado',
    // Se evalúa aunque fallen otros campos, para informar de todo lo que falta a la vez.
    when: () => true,
  },
);

export type CardInput = z.output<typeof cardInputSchema>;

export const cardListQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().max(100).default(50)),
  collectionId: z.preprocess(emptyToUndefined, z.uuid().optional()),
  season: z.preprocess(emptyToUndefined, z.coerce.number().int().optional()),
  player: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  team: z.preprocess(emptyToUndefined, z.string().trim().max(50).optional()),
});

export type CardListQuery = z.output<typeof cardListQuerySchema>;

export const groupingCategories = ['season', 'collection', 'player', 'team'] as const;
export type GroupingCategory = (typeof groupingCategories)[number];

export const cardGroupQuerySchema = z.object({
  by: z.enum(groupingCategories, 'Categoría de agrupación no válida'),
});

export const collectionCreateSchema = z.object({
  name: text('El nombre de la colección', 100),
  season: seasonField,
  publisher: text('La editorial', 50),
  totalSequenceNumbers: z.coerce
    .number('El total de cromos es obligatorio')
    .int('El total de cromos debe ser un entero positivo')
    .positive('El total de cromos debe ser un entero positivo'),
});
