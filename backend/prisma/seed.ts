/**
 * Datos de desarrollo: 3 usuarios, 200 cromos en 5 colecciones y lista de deseos.
 * Es repetible: borra y recrea los usuarios de demostración.
 *
 * Cada colección tiene su lista de cromos (número → jugador), igual para todos los
 * usuarios, como en un álbum real. Los cromos no llevan foto propia: la interfaz muestra
 * la foto de referencia del jugador.
 */
import { isProduction } from '../src/config/env';
import { logger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';
import { redis } from '../src/lib/redis';
import { hashPassword } from '../src/services/auth.service';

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

type Player = [player: string, team: string];

/** Plantillas por equipo: se convierten en la lista de cromos de cada colección. */
const squad = (team: string, players: string[]): Player[] =>
  players.map((player) => [player, team]);

const LALIGA: Player[] = [
  ...squad('Barcelona', [
    'Marc-André ter Stegen',
    'Pau Cubarsí',
    'Ronald Araujo',
    'Jules Koundé',
    'Alejandro Balde',
    'Frenkie de Jong',
    'Pedri',
    'Gavi',
    'Dani Olmo',
    'Raphinha',
    'Lamine Yamal',
    'Robert Lewandowski',
  ]),
  ...squad('Real Madrid', [
    'Thibaut Courtois',
    'Dani Carvajal',
    'Antonio Rüdiger',
    'Éder Militão',
    'Federico Valverde',
    'Aurélien Tchouaméni',
    'Jude Bellingham',
    'Luka Modrić',
    'Arda Güler',
    'Rodrygo',
    'Vinícius Júnior',
    'Kylian Mbappé',
  ]),
  ...squad('Atlético de Madrid', [
    'Jan Oblak',
    'José María Giménez',
    'Koke',
    'Rodrigo De Paul',
    'Conor Gallagher',
    'Antoine Griezmann',
    'Julián Álvarez',
    'Alexander Sørloth',
  ]),
  ...squad('Athletic Club', ['Unai Simón', 'Oihan Sancet', 'Iñaki Williams', 'Nico Williams']),
  ...squad('Real Sociedad', ['Martín Zubimendi', 'Takefusa Kubo', 'Mikel Oyarzabal']),
  ...squad('Real Betis', ['Isco', 'Giovani Lo Celso']),
  ...squad('Villarreal', ['Dani Parejo', 'Ayoze Pérez']),
  ...squad('Valencia', ['Giorgi Mamardashvili', 'Hugo Duro']),
];

const PREMIER: Player[] = [
  ...squad('Manchester City', [
    'Ederson',
    'Rúben Dias',
    'Rodri',
    'Kevin De Bruyne',
    'Bernardo Silva',
    'Phil Foden',
    'Erling Haaland',
  ]),
  ...squad('Liverpool', [
    'Alisson Becker',
    'Virgil van Dijk',
    'Trent Alexander-Arnold',
    'Alexis Mac Allister',
    'Luis Díaz',
    'Mohamed Salah',
  ]),
  ...squad('Arsenal', [
    'David Raya',
    'William Saliba',
    'Gabriel Magalhães',
    'Declan Rice',
    'Martin Ødegaard',
    'Kai Havertz',
    'Bukayo Saka',
  ]),
  ...squad('Chelsea', ['Enzo Fernández', 'Moisés Caicedo', 'Nicolas Jackson', 'Cole Palmer']),
  ...squad('Manchester United', [
    'André Onana',
    'Bruno Fernandes',
    'Alejandro Garnacho',
    'Marcus Rashford',
  ]),
  ...squad('Tottenham', ['James Maddison', 'Son Heung-min']),
  ...squad('Newcastle', ['Bruno Guimarães', 'Alexander Isak']),
  ...squad('Aston Villa', ['Emiliano Martínez', 'Ollie Watkins']),
];

const UEFA: Player[] = [
  ...squad('Real Madrid', ['Jude Bellingham', 'Vinícius Júnior', 'Kylian Mbappé']),
  ...squad('Barcelona', ['Lamine Yamal', 'Robert Lewandowski']),
  ...squad('Manchester City', ['Phil Foden', 'Erling Haaland']),
  ...squad('Bayern Múnich', ['Jamal Musiala', 'Harry Kane']),
  ...squad('Bayer Leverkusen', ['Florian Wirtz']),
  ...squad('Inter de Milán', ['Lautaro Martínez']),
  ...squad('PSG', ['Achraf Hakimi', 'Ousmane Dembélé']),
  ...squad('Arsenal', ['Bukayo Saka']),
  ...squad('Liverpool', ['Mohamed Salah']),
  ...squad('AC Milan', ['Rafael Leão']),
  ...squad('Juventus', ['Dušan Vlahović']),
  ...squad('Atlético de Madrid', ['Antoine Griezmann']),
];

const MUNDIAL: Player[] = [
  ...squad('Argentina', ['Emiliano Martínez', 'Julián Álvarez', 'Lionel Messi']),
  ...squad('Francia', ['Antoine Griezmann', 'Olivier Giroud', 'Kylian Mbappé']),
  ...squad('Brasil', ['Vinícius Júnior', 'Neymar']),
  ...squad('Portugal', ['Bruno Fernandes', 'Cristiano Ronaldo']),
  ...squad('Croacia', ['Luka Modrić']),
  ...squad('Inglaterra', ['Jude Bellingham', 'Harry Kane']),
  ...squad('España', ['Pedri', 'Gavi', 'Álvaro Morata']),
  ...squad('Bélgica', ['Kevin De Bruyne']),
  ...squad('Marruecos', ['Yassine Bounou', 'Achraf Hakimi']),
  ...squad('Polonia', ['Robert Lewandowski']),
  ...squad('Países Bajos', ['Virgil van Dijk']),
];

const MATCH_ATTAX: Player[] = [
  ...squad('Manchester City', ['Rodri', 'Kevin De Bruyne', 'Erling Haaland']),
  ...squad('Real Madrid', ['Luka Modrić', 'Jude Bellingham', 'Vinícius Júnior']),
  ...squad('Barcelona', ['Pedri', 'Robert Lewandowski']),
  ...squad('Bayern Múnich', ['Jamal Musiala', 'Harry Kane']),
  ...squad('PSG', ['Kylian Mbappé']),
  ...squad('Liverpool', ['Virgil van Dijk', 'Mohamed Salah']),
  ...squad('Inter de Milán', ['Lautaro Martínez']),
  ...squad('Atlético de Madrid', ['Antoine Griezmann']),
];

const COLLECTIONS = [
  { name: 'Panini LaLiga', publisher: 'Panini', season: 2024, total: 90, checklist: LALIGA },
  {
    name: 'Panini Premier League',
    publisher: 'Panini',
    season: 2024,
    total: 72,
    checklist: PREMIER,
  },
  { name: 'Topps Chrome UEFA', publisher: 'Topps', season: 2024, total: 54, checklist: UEFA },
  { name: 'Panini Mundial', publisher: 'Panini', season: 2022, total: 63, checklist: MUNDIAL },
  {
    name: 'Topps Match Attax',
    publisher: 'Topps',
    season: 2023,
    total: 45,
    checklist: MATCH_ATTAX,
  },
];

/** Jugador del número indicado: la plantilla se repite si la colección tiene más números. */
function playerAt(name: string, sequenceNumber: number): Player {
  const checklist = COLLECTIONS.find((collection) => collection.name === name)?.checklist ?? [];
  return checklist[(sequenceNumber - 1) % checklist.length] as Player;
}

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

    const [player, team] = playerAt(collection.name, sequenceNumber);
    const purchased = random() < 0.45;

    await prisma.card.create({
      data: {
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

  const passwordHash = await hashPassword(PASSWORD);
  const collections = await seedCollections();

  await prisma.user.deleteMany({ where: { email: { in: USERS.map(({ email }) => email) } } });

  for (const { email, cards } of USERS) {
    const user = await prisma.user.create({
      data: { email, passwordHash, authProvider: 'local' },
    });
    await seedUserCards(user.id, cards, collections);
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
