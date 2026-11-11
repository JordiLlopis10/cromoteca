import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import { makeImage, PASSWORD, testApp, unique } from '../helpers';

const app = testApp();

afterAll(async () => {
  await prisma.$disconnect();
});

describe('flujo completo de un coleccionista', () => {
  it('registro → login → cromo → búsqueda → precios → álbum → deseos → estadísticas → exportación → logout', async () => {
    const email = `${unique('flow')}@example.com`;
    const collectionName = unique('Panini Liga');

    await request(app).post('/api/auth/register').send({ email, password: PASSWORD }).expect(201);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const { body: created } = await request(app)
      .post('/api/collections')
      .set(auth)
      .send({ name: collectionName, season: 2024, publisher: 'Panini', totalSequenceNumbers: 18 })
      .expect(201);
    const collectionId = created.collection.id;

    await request(app)
      .post('/api/wishlist')
      .set(auth)
      .send({ collectionId, sequenceNumber: 2 })
      .expect(201);

    const { body: added } = await request(app)
      .post('/api/cards')
      .set(auth)
      .field('playerName', 'Kylian Mbappé')
      .field('team', 'Real Madrid')
      .field('season', '2024')
      .field('collectionName', collectionName)
      .field('acquisitionSource', 'purchased')
      .field('purchasePrice', '35.00')
      .field('sequenceNumber', '2')
      .attach('image', await makeImage(300, 420), {
        filename: 'mbappe.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    const { body: found } = await request(app)
      .post('/api/search/cards')
      .set(auth)
      .send({ playerName: 'mbappé' })
      .expect(200);
    expect(found.cards).toHaveLength(1);

    const { body: prices } = await request(app)
      .get(`/api/prices/${added.card.id}`)
      .set(auth)
      .expect(200);
    expect(prices.prices).not.toBeNull();

    const { body: album } = await request(app)
      .get(`/api/albums/${collectionId}/pages/1`)
      .set(auth)
      .expect(200);
    expect(album.slots[1].card.playerName).toBe('Kylian Mbappé');
    expect(album.slots[1].wishlistEntry).toBeUndefined();
    expect(album.collectionInfo.completionPercentage).toBe(5.6);

    const { body: wishlist } = await request(app).get('/api/wishlist').set(auth).expect(200);
    expect(wishlist.items).toEqual([]);

    const { body: investment } = await request(app)
      .get('/api/statistics/investment')
      .set(auth)
      .expect(200);
    expect(investment.totalInvestment).toBe(35);

    const { body: statistics } = await request(app)
      .get('/api/statistics/collection')
      .set(auth)
      .expect(200);
    expect(statistics.topValuableCards).toHaveLength(1);

    const { text: csv } = await request(app).get('/api/export/csv').set(auth).expect(200);
    expect(csv).toContain('Kylian Mbappé,Real Madrid,2024');

    await request(app).post('/api/auth/logout').set(auth).expect(200);
    await request(app).get('/api/cards').set(auth).expect(401);
  });
});

describe('infraestructura de la API', () => {
  it('GET /api/health comprueba la base de datos', async () => {
    const { body } = await request(app).get('/api/health').expect(200);
    expect(body).toEqual({ status: 'ok' });
  });

  it('las rutas desconocidas devuelven un 404 estructurado', async () => {
    const { body } = await request(app).get('/api/no-existe').expect(404);

    expect(body.error).toMatchObject({
      category: 'NOT_FOUND_ERROR',
      statusCode: 404,
      requestId: expect.stringMatching(/^req_/),
      timestamp: expect.any(String),
    });
  });

  it('un JSON mal formado devuelve 400 y no 500', async () => {
    const { body } = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);

    expect(body.error.category).toBe('VALIDATION_ERROR');
  });

  it('propaga el identificador de petición', async () => {
    const response = await request(app).get('/api/health').set('X-Request-Id', 'mi-peticion');
    expect(response.headers['x-request-id']).toBe('mi-peticion');
  });

  it.each([
    ['get', '/api/cards'],
    ['post', '/api/search/cards'],
    ['get', '/api/collections'],
    ['get', '/api/albums/00000000-0000-4000-8000-000000000000/metadata'],
    ['get', '/api/wishlist'],
    ['get', '/api/statistics/collection'],
    ['get', '/api/statistics/investment'],
    ['get', '/api/export/csv'],
    ['get', '/api/prices/00000000-0000-4000-8000-000000000000'],
  ] as const)('%s %s exige autenticación', async (method, path) => {
    await request(app)[method](path).expect(401);
  });
});
