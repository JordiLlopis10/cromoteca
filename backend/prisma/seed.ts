/**
 * Datos de desarrollo: 3 usuarios, 200 cromos en 5 colecciones y lista de deseos.
 * Es repetible: borra y recrea los usuarios de demostración.
 */
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { env, isProduction } from '../src/config/env';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { redis } from '../src/lib/redis';
import { hashPassword } from '../src/services/auth.service';
import { uploadImage } from '../src/services/image.service';
import { storage } from '../src/storage';

const PASSWORD = 'Password123!';

interface DemoUser {
  email: string;
  cards: number;
}

const USERS: DemoUser[] = [
  { email: 'ana@cromoteca.dev', cards: 120 },
  { email: 'bruno@cromoteca.dev', cards: 60 },
  { email: 'carla@cromoteca.dev', cards: 20 },
];

const COLLECTIONS = [
  { name: 'Panini LaLiga', publisher: 'Panini', season: 2024, total: 90 },
  { name: 'Panini Premier League', publisher: 'Panini', season: 2024, total: 72 },
  { name: 'Topps Chrome UEFA', publisher: 'Topps', season: 2024, total: 54 },
  { name: 'Panini Mundial', publisher: 'Panini', season: 2022, total: 63 },
  { name: 'Topps Match Attax', publisher: 'Topps', season: 2023, total: 45 },
];

const PLAYERS: Array<[player: string, team: string, primary: string, secondary: string]> = [
  ['Lamine Yamal', 'Barcelona', '#A50044', '#004D98'],
  ['Pedri', 'Barcelona', '#A50044', '#004D98'],
  ['Robert Lewandowski', 'Barcelona', '#A50044', '#004D98'],
  ['Kylian Mbappé', 'Real Madrid', '#1B1F3B', '#C9A227'],
  ['Vinícius Júnior', 'Real Madrid', '#1B1F3B', '#C9A227'],
  ['Jude Bellingham', 'Real Madrid', '#1B1F3B', '#C9A227'],
  ['Antoine Griezmann', 'Atlético de Madrid', '#CB3524', '#272E61'],
  ['Julián Álvarez', 'Atlético de Madrid', '#CB3524', '#272E61'],
  ['Nico Williams', 'Athletic Club', '#EE2523', '#111111'],
  ['Mikel Oyarzabal', 'Real Sociedad', '#0067B1', '#E8E8E8'],
  ['Isco', 'Real Betis', '#0BB363', '#E8E8E8'],
  ['Erling Haaland', 'Manchester City', '#6CABDD', '#1C2C5B'],
  ['Phil Foden', 'Manchester City', '#6CABDD', '#1C2C5B'],
  ['Mohamed Salah', 'Liverpool', '#C8102E', '#00B2A9'],
  ['Virgil van Dijk', 'Liverpool', '#C8102E', '#00B2A9'],
  ['Bukayo Saka', 'Arsenal', '#EF0107', '#063672'],
  ['Declan Rice', 'Arsenal', '#EF0107', '#063672'],
  ['Cole Palmer', 'Chelsea', '#034694', '#DBA111'],
  ['Bruno Fernandes', 'Manchester United', '#DA291C', '#FBE122'],
  ['Harry Kane', 'Bayern Múnich', '#DC052D', '#0066B2'],
  ['Jamal Musiala', 'Bayern Múnich', '#DC052D', '#0066B2'],
  ['Lautaro Martínez', 'Inter de Milán', '#0068A8', '#111111'],
  ['Ousmane Dembélé', 'PSG', '#004170', '#DA291C'],
  ['Lionel Messi', 'Inter Miami', '#F7B5CD', '#231F20'],
  ['Cristiano Ronaldo', 'Al Nassr', '#FFD500', '#00428C'],
];

/** Generador determinista: el seed produce siempre los mismos datos. */
function seededRandom(initial: number): () => number {
  let state = initial;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const random = seededRandom(20261106);
const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)] as T;

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Ilustración genérica de cromo: una silueta con el nombre, sin marcas ni fotos reales. */
function cardArt(
  player: string,
  team: string,
  number: number,
  primary: string,
  secondary: string,
): Promise<Buffer> {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="500" height="700">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${primary}"/>
        <stop offset="1" stop-color="${secondary}"/>
      </linearGradient>
    </defs>
    <rect width="500" height="700" fill="url(#bg)"/>
    <circle cx="250" cy="330" r="190" fill="#ffffff" opacity="0.08"/>
    <circle cx="250" cy="270" r="62" fill="#ffffff" opacity="0.92"/>
    <path d="M125 455 Q130 345 250 345 Q370 345 375 455 Z" fill="#ffffff" opacity="0.92"/>
    <rect x="40" y="450" width="420" height="90" rx="10" fill="#0f172a" opacity="0.88"/>
    <text x="250" y="492" text-anchor="middle" font-family="Arial, sans-serif"
      font-size="${player.length > 16 ? 30 : 36}" font-weight="700" fill="#ffffff">${escapeXml(player)}</text>
    <text x="250" y="524" text-anchor="middle" font-family="Arial, sans-serif"
      font-size="22" fill="#cbd5e1">${escapeXml(team)}</text>
    <circle cx="86" cy="168" r="40" fill="#0f172a" opacity="0.88"/>
    <text x="86" y="180" text-anchor="middle" font-family="Arial, sans-serif"
      font-size="34" font-weight="700" fill="#ffffff">${number}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function seedCollections() {
  const collections = [];
  for (const { name, publisher, season, total } of COLLECTIONS) {
    collections.push(
      await prisma.collection.upsert({
        where: { name_season: { name, season } },
        update: { publisher, totalSequenceNumbers: total },
        create: { name, publisher, season, totalSequenceNumbers: total },
      }),
    );
  }
  return collections;
}

type SeededCollection = Awaited<ReturnType<typeof seedCollections>>[number];

async function seedUserCards(
  userId: string,
  count: number,
  collections: SeededCollection[],
  withImages: boolean,
): Promise<void> {
  const free = new Map(
    collections.map((collection) => [
      collection.id,
      Array.from({ length: collection.totalSequenceNumbers }, (_, index) => index + 1).sort(
        () => random() - 0.5,
      ),
    ]),
  );

  for (let index = 0; index < count; index += 1) {
    const collection = collections[index % collections.length] as SeededCollection;
    const sequenceNumber = free.get(collection.id)?.pop();
    if (sequenceNumber === undefined) continue;

    const [player, team, primary, secondary] = pick(PLAYERS);
    const purchased = random() < 0.45;
    const id = randomUUID();
    const urls = withImages
      ? await uploadImage(await cardArt(player, team, sequenceNumber, primary, secondary), {
          userId,
          cardId: id,
        })
      : null;

    await prisma.card.create({
      data: {
        id,
        userId,
        collectionId: collection.id,
        collectionName: collection.name,
        playerName: player,
        team,
        season: collection.season,
        acquisitionSource: purchased ? 'purchased' : 'pack_opening',
        purchasePrice: purchased ? Number((1 + random() * 40).toFixed(2)) : null,
        packCost: purchased ? null : random() < 0.5 ? 1.2 : 0,
        sequenceNumber,
        imageUrl: urls?.original ?? null,
        thumbnailUrl: urls?.thumbnail ?? null,
        optimizedUrl: urls?.optimized ?? null,
      },
    });
  }
}

async function seedWishlist(userId: string, collections: SeededCollection[]): Promise<void> {
  const priorities = ['high', 'medium', 'low'];
  const statuses = ['wanted', 'needed'];

  for (const collection of collections) {
    const owned = await prisma.card.findMany({
      where: { userId, collectionId: collection.id },
      select: { sequenceNumber: true },
    });
    const ownedNumbers = new Set(owned.map((card) => card.sequenceNumber));
    const missing = Array.from(
      { length: collection.totalSequenceNumbers },
      (_, index) => index + 1,
    ).filter((sequenceNumber) => !ownedNumbers.has(sequenceNumber));

    for (const sequenceNumber of missing.slice(0, 3)) {
      await prisma.wishlistItem.create({
        data: {
          userId,
          collectionId: collection.id,
          sequenceNumber,
          priority: pick(priorities),
          status: pick(statuses),
        },
      });
    }
  }
}

async function main(): Promise<void> {
  if (isProduction) {
    throw new Error('El seed crea cuentas con contraseña conocida: no se ejecuta en producción');
  }

  const withImages = env.STORAGE_DRIVER === 'local' || Boolean(env.S3_ENDPOINT);
  if (withImages) {
    await storage.prepare?.();
  }
  const passwordHash = await hashPassword(PASSWORD);
  const collections = await seedCollections();

  await prisma.user.deleteMany({ where: { email: { in: USERS.map(({ email }) => email) } } });

  for (const { email, cards } of USERS) {
    const user = await prisma.user.create({
      data: { email, passwordHash, authProvider: 'local' },
    });
    await seedUserCards(user.id, cards, collections, withImages);
    await seedWishlist(user.id, collections);
    logger.info(`Usuario de demostración: ${email} (${cards} cromos)`);
  }

  logger.info(`Seed completado. Contraseña de las cuentas: ${PASSWORD}`);
}

main()
  .catch((error: unknown) => {
    logger.error('Falló el seed', { error: String(error) });
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    redis.disconnect();
  });
