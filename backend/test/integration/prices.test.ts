import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import { redis } from '../../src/lib/redis';
import { cardCacheKey } from '../../src/services/price/priceCache';
import { cardHistoryStore, prunePriceHistory } from '../../src/services/price/price.service';
import type { PriceData } from '../../src/services/price/types';
import { bearer, createCard, createUser, testApp, type TestUser } from '../helpers';

const app = testApp();
const DAY_MS = 24 * 60 * 60 * 1000;

let user: TestUser;

beforeAll(async () => {
  user = await createUser();
});

afterAll(async () => {
  await prisma.$disconnect();
});

function storedPrice(cardId: string, amount: number, daysAgo: number, currency = 'EUR') {
  return {
    cardId,
    amount,
    currency,
    source: 'ebay',
    listingType: 'sale',
    recordedAt: new Date(Date.now() - daysAgo * DAY_MS),
  };
}

describe('GET /api/prices/:cardId', () => {
  it('devuelve precios agregados y los marca como simulados', async () => {
    const card = await createCard(user);

    const { body } = await request(app).get(`/api/prices/${card.id}`).set(bearer(user)).expect(200);

    expect(body.isStale).toBe(false);
    expect(body.prices.isSimulated).toBe(true);
    expect(body.prices.currentListings.length).toBeGreaterThan(0);
    expect(body.prices.sales90Days.length).toBeGreaterThan(0);
    expect(body.prices.last30Days.average).toBeGreaterThan(0);
    expect(body.prices.last30Days.min).toBeLessThanOrEqual(body.prices.last30Days.max);
  });

  it('almacena importe, fuente, moneda y fecha en el histórico (Req 11.1)', async () => {
    const card = await createCard(user);

    await request(app).get(`/api/prices/${card.id}`).set(bearer(user)).expect(200);

    const rows = await prisma.priceHistory.findMany({ where: { cardId: card.id } });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).toMatchObject({ currency: 'EUR', source: 'mock' });
    expect(rows[0]?.recordedAt).toBeInstanceOf(Date);
  });

  it('una segunda consulta usa la caché y no añade histórico', async () => {
    const card = await createCard(user);
    await request(app).get(`/api/prices/${card.id}`).set(bearer(user)).expect(200);
    const before = await prisma.priceHistory.count({ where: { cardId: card.id } });

    const { body } = await request(app).get(`/api/prices/${card.id}`).set(bearer(user)).expect(200);

    expect(body.prices.dataAge).toBeGreaterThanOrEqual(0);
    await expect(prisma.priceHistory.count({ where: { cardId: card.id } })).resolves.toBe(before);
  });

  it('impide consultar precios de un cromo ajeno', async () => {
    const card = await createCard(user);
    const stranger = await createUser();

    await request(app).get(`/api/prices/${card.id}`).set(bearer(stranger)).expect(403);
  });

  it('devuelve 404 si el cromo no existe', async () => {
    await request(app)
      .get('/api/prices/00000000-0000-4000-8000-000000000000')
      .set(bearer(user))
      .expect(404);
  });

  it('editar el cromo invalida la caché: la búsqueda ya no sería la misma', async () => {
    const card = await createCard(user);
    await request(app).get(`/api/prices/${card.id}`).set(bearer(user)).expect(200);
    await expect(redis.get(cardCacheKey(card.id))).resolves.not.toBeNull();

    await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(user))
      .send({ playerName: 'Otro Jugador' })
      .expect(200);

    await expect(redis.get(cardCacheKey(card.id))).resolves.toBeNull();
  });
});

describe('cardHistoryStore', () => {
  const sale: PriceData = {
    amount: 12,
    currency: 'EUR',
    source: 'ebay',
    listingType: 'sale',
    timestamp: new Date(Date.now() - 3 * DAY_MS).toISOString(),
  };

  it('no duplica una venta que vuelve a aparecer en otra consulta', async () => {
    const card = await createCard(user);
    const store = cardHistoryStore(card.id);

    await store.saveAndLoad([sale]);
    const history = await store.saveAndLoad([sale]);

    expect(history).toHaveLength(1);
    await expect(prisma.priceHistory.count({ where: { cardId: card.id } })).resolves.toBe(1);
  });

  it('devuelve el histórico anterior junto a los puntos nuevos', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.create({ data: storedPrice(card.id, 50, 10) });

    const history = await cardHistoryStore(card.id).saveAndLoad([sale]);

    expect(history.map((point) => point.amount).sort()).toEqual([12, 50]);
  });
});

describe('GET /api/prices/:cardId/history', () => {
  const history = (cardId: string, query = '') =>
    request(app).get(`/api/prices/${cardId}/history${query}`).set(bearer(user));

  it('sin datos informa de que no hay historial reciente (Req 11.7)', async () => {
    const card = await createCard(user);

    const { body } = await history(card.id).expect(200);

    expect(body.history).toEqual([]);
    expect(body.notice).toBe('none');
    expect(body.message).toBe('No hay historial de precios reciente disponible');
  });

  it('avisa si hay menos de 7 días de datos (Req 11.6)', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: [storedPrice(card.id, 10, 1), storedPrice(card.id, 20, 2)],
    });

    const { body } = await history(card.id).expect(200);

    expect(body.history).toHaveLength(2);
    expect(body.notice).toBe('limited');
    expect(body.message).toContain('limitados');
  });

  it('con 7 días o más no muestra aviso', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: Array.from({ length: 7 }, (_, day) => storedPrice(card.id, 10, day + 1)),
    });

    const { body } = await history(card.id).expect(200);

    expect(body.notice).toBeNull();
    expect(body.message).toBeNull();
  });

  it('calcula media, máximo y mínimo de los últimos 30 días (Req 11.3, 11.4)', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: [
        storedPrice(card.id, 10, 1),
        storedPrice(card.id, 30, 2),
        storedPrice(card.id, 1000, 40),
      ],
    });

    const { body } = await history(card.id).expect(200);

    expect(body.summary).toMatchObject({ average: 20, min: 10, max: 30, count: 2 });
  });

  it('no mezcla monedas en el resumen', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: [storedPrice(card.id, 10, 1), storedPrice(card.id, 5000, 1, 'JPY')],
    });

    const { body } = await history(card.id).expect(200);

    expect(body.summary).toMatchObject({ average: 10, currency: 'EUR', count: 1 });
  });

  it('muestra todos los puntos de un mismo día (Req 11.5)', async () => {
    const card = await createCard(user);
    const recordedAt = new Date();
    await prisma.priceHistory.createMany({
      data: [
        { ...storedPrice(card.id, 10, 0), recordedAt },
        { ...storedPrice(card.id, 20, 0), recordedAt },
      ],
    });

    const { body } = await history(card.id).expect(200);

    expect(body.history).toHaveLength(1);
    expect(body.history[0].prices).toHaveLength(2);
  });

  it('admite otros periodos con el parámetro days', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: [storedPrice(card.id, 10, 1), storedPrice(card.id, 20, 60)],
    });

    const { body } = await history(card.id, '?days=90').expect(200);

    expect(body.summary.count).toBe(2);
  });

  it('rechaza un periodo fuera de rango', async () => {
    const card = await createCard(user);
    await history(card.id, '?days=91').expect(400);
  });

  it('impide consultar el historial de un cromo ajeno', async () => {
    const card = await createCard(user);
    const stranger = await createUser();

    await request(app).get(`/api/prices/${card.id}/history`).set(bearer(stranger)).expect(403);
  });
});

describe('prunePriceHistory', () => {
  it('borra lo que supera los 90 días y conserva el resto', async () => {
    const card = await createCard(user);
    await prisma.priceHistory.createMany({
      data: [storedPrice(card.id, 10, 89), storedPrice(card.id, 20, 91)],
    });

    await prunePriceHistory();

    const rows = await prisma.priceHistory.findMany({ where: { cardId: card.id } });
    expect(rows.map((row) => row.amount.toNumber())).toEqual([10]);
  });
});
