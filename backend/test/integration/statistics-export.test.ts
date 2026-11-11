import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import { generateCSVStream } from '../../src/services/export.service';
import {
  bearer,
  createCard,
  createCollection,
  createUser,
  testApp,
  unique,
  type TestUser,
} from '../helpers';

const app = testApp();

afterAll(async () => {
  await prisma.$disconnect();
});

const collectionStats = (user: TestUser) =>
  request(app).get('/api/statistics/collection').set(bearer(user)).expect(200);
const investmentStats = (user: TestUser) =>
  request(app).get('/api/statistics/investment').set(bearer(user)).expect(200);

function marketPrice(cardId: string, amount: number, currency = 'EUR') {
  return prisma.priceHistory.create({
    data: { cardId, amount, currency, source: 'ebay', listingType: 'listing' },
  });
}

describe('GET /api/statistics/collection', () => {
  it('con la colección vacía devuelve ceros y un mensaje (Req 15.13)', async () => {
    const user = await createUser();

    const { body } = await collectionStats(user);

    expect(body).toMatchObject({
      totalCards: 0,
      cardsByAcquisition: { purchased: 0, packOpening: 0 },
      collectionsByCompletion: [],
      topValuableCards: [],
      message: 'Tu colección está vacía',
    });
  });

  it('cuenta los cromos por fuente de adquisición', async () => {
    const user = await createUser();
    await createCard(user);
    await createCard(user);
    await createCard(user, { acquisitionSource: 'pack_opening', purchasePrice: undefined });

    const { body } = await collectionStats(user);

    expect(body.totalCards).toBe(3);
    expect(body.cardsByAcquisition).toEqual({ purchased: 2, packOpening: 1 });
    expect(body.message).toBeNull();
  });

  it('calcula la completitud por colección con 1 decimal', async () => {
    const user = await createUser();
    const collection = await createCollection(user, 3);
    await createCard(user, {
      collectionName: collection.name,
      season: collection.season,
      sequenceNumber: 1,
    });

    const { body } = await collectionStats(user);

    expect(body.collectionsByCompletion).toEqual([
      {
        collectionId: collection.id,
        collectionName: collection.name,
        season: collection.season,
        totalCards: 3,
        ownedCards: 1,
        completionPercentage: 33.3,
      },
    ]);
  });

  it('devuelve los 5 cromos más valiosos ordenados por precio (Req 15.9)', async () => {
    const user = await createUser();
    for (const amount of [10, 60, 30, 50, 20, 40]) {
      const card = await createCard(user, { playerName: `Jugador ${amount}` });
      await marketPrice(card.id, amount);
    }

    const { body } = await collectionStats(user);

    expect(
      body.topValuableCards.map(
        (entry: { currentMarketPrice: number }) => entry.currentMarketPrice,
      ),
    ).toEqual([60, 50, 40, 30, 20]);
    expect(body.topValuableCards[0].card.playerName).toBe('Jugador 60');
    expect(body.marketDataMessage).toBeNull();
  });

  it('si hay menos de 5 con precio muestra todos los disponibles (Req 15.10)', async () => {
    const user = await createUser();
    const card = await createCard(user);
    await createCard(user, { playerName: 'Sin precio' });
    await marketPrice(card.id, 10);

    const { body } = await collectionStats(user);

    expect(body.topValuableCards).toHaveLength(1);
  });

  it('sin precios de mercado lo indica (Req 15.11)', async () => {
    const user = await createUser();
    await createCard(user);

    const { body } = await collectionStats(user);

    expect(body.topValuableCards).toEqual([]);
    expect(body.marketDataMessage).toBe('Los datos de precios de mercado no están disponibles');
  });

  it('no compara precios en otra moneda', async () => {
    const user = await createUser();
    const card = await createCard(user);
    await marketPrice(card.id, 5000, 'JPY');

    const { body } = await collectionStats(user);

    expect(body.topValuableCards).toEqual([]);
  });

  it('se actualiza al momento al añadir y borrar cromos (Req 15.12)', async () => {
    const user = await createUser();
    const card = await createCard(user);
    expect((await collectionStats(user)).body.totalCards).toBe(1);

    await request(app).delete(`/api/cards/${card.id}`).set(bearer(user)).expect(200);

    expect((await collectionStats(user)).body.totalCards).toBe(0);
  });
});

describe('GET /api/statistics/investment', () => {
  it('sin cromos devuelve inversión cero', async () => {
    const user = await createUser();

    const { body } = await investmentStats(user);

    expect(body).toMatchObject({
      totalInvestment: 0,
      currency: 'EUR',
      breakdown: { directPurchases: 0, packOpenings: 0 },
      estimatedValue: 0,
      roi: null,
      pricedCards: 0,
    });
  });

  it('suma compras y sobres con su desglose (Req 6.8)', async () => {
    const user = await createUser();
    await createCard(user, { purchasePrice: 10.1 });
    await createCard(user, { purchasePrice: 20.2 });
    await createCard(user, {
      acquisitionSource: 'pack_opening',
      purchasePrice: undefined,
      packCost: 1.5,
    });

    const { body } = await investmentStats(user);

    expect(body.totalInvestment).toBe(31.8);
    expect(body.breakdown).toEqual({ directPurchases: 30.3, packOpenings: 1.5 });
  });

  it('un sobre sin coste no añade inversión', async () => {
    const user = await createUser();
    await createCard(user, { acquisitionSource: 'pack_opening', purchasePrice: undefined });

    const { body } = await investmentStats(user);

    expect(body.totalInvestment).toBe(0);
  });

  it('no suma monedas distintas', async () => {
    const user = await createUser();
    await createCard(user, { purchasePrice: 10 });
    await createCard(user, { purchasePrice: 20 });
    await createCard(user, { purchasePrice: 100, currency: 'USD' });

    const { body } = await investmentStats(user);

    expect(body).toMatchObject({ totalInvestment: 30, currency: 'EUR' });
    expect(body.byCurrency).toHaveLength(2);
    expect(body.byCurrency[1]).toMatchObject({ currency: 'USD', totalInvestment: 100 });
  });

  it('calcula la rentabilidad solo con los cromos que tienen precio de mercado', async () => {
    const user = await createUser();
    const priced = await createCard(user, { purchasePrice: 10 });
    await createCard(user, { purchasePrice: 1000, playerName: 'Sin precio' });
    await marketPrice(priced.id, 15);

    const { body } = await investmentStats(user);

    expect(body).toMatchObject({ estimatedValue: 15, roi: 50, pricedCards: 1 });
  });
});

describe('GET /api/export/csv', () => {
  const exportCsv = (user: TestUser) =>
    request(app).get('/api/export/csv').set(bearer(user)).expect(200);

  it('requiere autenticación', async () => {
    await request(app).get('/api/export/csv').expect(401);
  });

  it('descarga un CSV UTF-8 con el nombre de archivo requerido', async () => {
    const user = await createUser();

    const response = await exportCsv(user);

    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers['content-disposition']).toMatch(
      /^attachment; filename="collection_export_\d{8}_\d{6}\.csv"$/,
    );
  });

  it('una colección vacía genera solo la cabecera (Req 14.8)', async () => {
    const user = await createUser();

    const response = await exportCsv(user);

    expect(response.text).toBe('player,team,season,collection,acquisition_source,price,currency\n');
  });

  it('incluye todos los cromos en el orden definido', async () => {
    const user = await createUser();
    const collectionA = unique('A Coleccion');
    const collectionB = unique('B Coleccion');
    await createCard(user, { playerName: 'Zidane', collectionName: collectionB, season: 2002 });
    await createCard(user, { playerName: 'Raul', collectionName: collectionA, season: 2002 });
    await createCard(user, { playerName: 'Xavi', collectionName: collectionA, season: 2010 });
    await createCard(user, { playerName: 'Iniesta', collectionName: collectionA, season: 2010 });

    const lines = (await exportCsv(user)).text.trimEnd().split('\n').slice(1);

    expect(lines.map((line) => line.split(',')[0])).toEqual(['Iniesta', 'Xavi', 'Raul', 'Zidane']);
  });

  it('exporta precio y coste de sobre, y escapa los valores', async () => {
    const user = await createUser();
    const collectionName = unique('Exportacion');
    await createCard(user, {
      playerName: 'Messi, Lionel',
      collectionName,
      purchasePrice: 25.5,
    });
    await createCard(user, {
      playerName: 'Pedri',
      collectionName,
      acquisitionSource: 'pack_opening',
      purchasePrice: undefined,
      packCost: 1.2,
    });

    const { text } = await exportCsv(user);

    expect(text).toContain(`"Messi, Lionel",Al Nassr,2024,${collectionName},purchased,25.50,EUR`);
    expect(text).toContain(`Pedri,Al Nassr,2024,${collectionName},pack_opening,1.20,EUR`);
  });

  it('no incluye cromos de otros usuarios', async () => {
    const user = await createUser();
    const other = await createUser();
    await createCard(other, { playerName: 'Ajeno' });

    const { text } = await exportCsv(user);

    expect(text).not.toContain('Ajeno');
  });

  it('conserva los acentos', async () => {
    const user = await createUser();
    await createCard(user, { playerName: 'Kylian Mbappé' });

    expect((await exportCsv(user)).text).toContain('Kylian Mbappé');
  });
});

describe('GET /api/export/csv por streaming', () => {
  it('por encima de 10.000 cromos exporta por lotes', async () => {
    const user = await createUser();
    const card = await createCard(user, { totalSequenceNumbers: 11_000, sequenceNumber: 1 });
    await prisma.card.createMany({
      data: Array.from({ length: 10_000 }, (_, index) => ({
        userId: user.id,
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

    const response = await request(app).get('/api/export/csv').set(bearer(user)).expect(200);

    expect(response.headers['content-disposition']).toMatch(/collection_export_\d{8}_\d{6}\.csv/);
    expect(response.text.trimEnd().split('\n')).toHaveLength(10_002);
  });
});

describe('generateCSVStream', () => {
  it('recorre los lotes sin repetir ni perder cromos', async () => {
    const user = await createUser();
    const card = await createCard(user, { totalSequenceNumbers: 3000, sequenceNumber: 1 });
    await prisma.card.createMany({
      data: Array.from({ length: 2100 }, (_, index) => ({
        userId: user.id,
        collectionId: card.collectionId,
        playerName: 'Mismo Nombre',
        team: `Equipo ${index}`,
        season: 2024,
        collectionName: String(card.collectionName),
        acquisitionSource: 'purchased',
        purchasePrice: 1,
        sequenceNumber: index + 2,
      })),
    });

    let content = '';
    for await (const chunk of generateCSVStream(user.id)) {
      content += chunk;
    }

    const lines = content.trimEnd().split('\n');
    expect(lines).toHaveLength(2102);
    expect(new Set(lines).size).toBe(2102);
  });

  it('con una colección vacía emite solo la cabecera', async () => {
    const user = await createUser();
    const chunks: string[] = [];
    for await (const chunk of generateCSVStream(user.id)) {
      chunks.push(chunk);
    }
    expect(chunks.join('')).toBe(
      'player,team,season,collection,acquisition_source,price,currency\n',
    );
  });
});
