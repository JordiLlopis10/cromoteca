import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import { NO_RESULTS_MESSAGE, searchCards } from '../../src/services/search.service';
import { bearer, createCard, createUser, testApp, unique, type TestUser } from '../helpers';

const app = testApp();

let user: TestUser;
const collectionName = unique('Busqueda');

beforeAll(async () => {
  user = await createUser();
  await createCard(user, {
    collectionName,
    playerName: 'Lionel Messi',
    team: 'Inter Miami',
    sequenceNumber: 1,
    totalSequenceNumbers: 200,
  });
  await createCard(user, {
    collectionName,
    playerName: 'Cristiano Ronaldo',
    team: 'Al Nassr',
    sequenceNumber: 2,
  });
  await createCard(user, {
    collectionName,
    playerName: 'Neymar Jr',
    team: 'Santos',
    sequenceNumber: 3,
    acquisitionSource: 'pack_opening',
    purchasePrice: undefined,
  });
  await createCard(user, {
    playerName: 'Lionel Messi',
    team: 'Barcelona',
    season: 2015,
    collectionName: unique('Antigua'),
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

const search = (filters: Record<string, unknown>, asUser: TestUser = user) =>
  request(app).post('/api/search/cards').set(bearer(asUser)).send(filters);

const names = (body: { cards: Array<{ playerName: string }> }) =>
  body.cards.map((card) => card.playerName);

describe('POST /api/search/cards', () => {
  it('requiere autenticación', async () => {
    await request(app).post('/api/search/cards').send({}).expect(401);
  });

  it('busca por nombre sin distinguir mayúsculas', async () => {
    const { body } = await search({ playerName: 'mESSi' }).expect(200);
    expect(names(body)).toEqual(['Lionel Messi', 'Lionel Messi']);
  });

  it('encuentra texto parcial en cualquier parte del nombre (Req 3.7)', async () => {
    const { body } = await search({ playerName: 'naldo' }).expect(200);
    expect(names(body)).toEqual(['Cristiano Ronaldo']);
  });

  it('encuentra texto parcial en el equipo', async () => {
    const { body } = await search({ team: 'miam' }).expect(200);
    expect(names(body)).toEqual(['Lionel Messi']);
  });

  it('filtra por temporada', async () => {
    const { body } = await search({ season: 2015 }).expect(200);
    expect(body.cards).toHaveLength(1);
    expect(body.cards[0].team).toBe('Barcelona');
  });

  it('filtra por colección sin distinguir mayúsculas', async () => {
    const { body } = await search({ collectionName: collectionName.toUpperCase() }).expect(200);
    expect(body.totalCount).toBe(3);
  });

  it('filtra por fuente de adquisición', async () => {
    const { body } = await search({ acquisitionSource: 'pack_opening' }).expect(200);
    expect(names(body)).toEqual(['Neymar Jr']);
  });

  it('combina varios filtros a la vez', async () => {
    const { body } = await search({ playerName: 'messi', season: 2015, team: 'barcelona' }).expect(
      200,
    );
    expect(body.totalCount).toBe(1);
  });

  it('exige 2 caracteres para la coincidencia parcial (Req 3.8)', async () => {
    const response = await search({ playerName: 'm' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('2 caracteres');
  });

  it('informa cuando no hay resultados (Req 3.6)', async () => {
    const { body } = await search({ playerName: 'Maradona' }).expect(200);

    expect(body.cards).toEqual([]);
    expect(body.totalCount).toBe(0);
    expect(body.message).toBe(NO_RESULTS_MESSAGE);
  });

  it('devuelve los datos que muestra el listado de resultados (Req 3.11)', async () => {
    const { body } = await search({ playerName: 'Ronaldo' }).expect(200);

    expect(body.cards[0]).toEqual(
      expect.objectContaining({
        thumbnailUrl: null,
        playerName: 'Cristiano Ronaldo',
        team: 'Al Nassr',
        season: 2024,
        collectionName,
        acquisitionSource: 'purchased',
      }),
    );
  });

  it('nunca devuelve cromos de otro usuario', async () => {
    const other = await createUser();
    const { body } = await search({ playerName: 'messi' }, other).expect(200);
    expect(body.cards).toEqual([]);
  });

  it('informa del tiempo de ejecución', async () => {
    const { body } = await search({ playerName: 'messi' }).expect(200);
    expect(body.executionTime).toEqual(expect.any(Number));
    expect(body.executionTime).toBeLessThan(2000);
  });

  it('no interpreta inyección SQL', async () => {
    const { body } = await search({ playerName: "' OR '1'='1" }).expect(200);
    expect(body.cards).toHaveLength(0);
  });

  it('trata % y _ como texto literal', async () => {
    const percent = await search({ playerName: '%%' }).expect(200);
    const underscore = await search({ playerName: '__' }).expect(200);

    expect(percent.body.cards).toHaveLength(0);
    expect(underscore.body.cards).toHaveLength(0);
  });

  it('agota el tiempo con un error que permite reintentar (Req 3.12)', async () => {
    await expect(searchCards(user.id, {}, 0)).rejects.toMatchObject({
      statusCode: 504,
      category: 'TIMEOUT_ERROR',
    });
  });
});

describe('más de 100 coincidencias', () => {
  it('devuelve 100 cromos e indica el total (Req 3.4, 3.5)', async () => {
    const bulkUser = await createUser();
    const card = await createCard(bulkUser, { totalSequenceNumbers: 200, sequenceNumber: 1 });
    await prisma.card.createMany({
      data: Array.from({ length: 119 }, (_, index) => ({
        userId: bulkUser.id,
        collectionId: card.collectionId,
        playerName: `Jugador ${index}`,
        team: 'Equipo',
        season: 2024,
        collectionName: String(card.collectionName),
        acquisitionSource: 'purchased',
        purchasePrice: 1,
        sequenceNumber: index + 2,
      })),
    });

    const { body } = await search({ team: 'equipo' }, bulkUser).expect(200);

    expect(body.cards).toHaveLength(100);
    expect(body.totalCount).toBe(119);
    expect(body.hasMore).toBe(true);
  });
});
