import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import {
  bearer,
  createCard,
  createCollection,
  createUser,
  testApp,
  type TestUser,
} from '../helpers';

const app = testApp();

let user: TestUser;
let collection: { id: string; name: string; season: number };

const addCard = (
  owner: TestUser,
  sequenceNumber: number,
  playerName = `Jugador ${sequenceNumber}`,
) =>
  createCard(owner, {
    collectionName: collection.name,
    season: collection.season,
    sequenceNumber,
    playerName,
  });

const addWish = (owner: TestUser, body: Record<string, unknown>) =>
  request(app)
    .post('/api/wishlist')
    .set(bearer(owner))
    .send({ collectionId: collection.id, ...body });

const albumPage = (owner: TestUser, page: number) =>
  request(app).get(`/api/albums/${collection.id}/pages/${page}`).set(bearer(owner));

beforeAll(async () => {
  user = await createUser();
  collection = await createCollection(user, 20);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('GET /api/albums/:collectionId/pages/:pageNumber', () => {
  let albumUser: TestUser;

  beforeAll(async () => {
    albumUser = await createUser();
    await addCard(albumUser, 1);
    await addCard(albumUser, 5);
    await addCard(albumUser, 10);
    await addWish(albumUser, { sequenceNumber: 2, priority: 'high' }).expect(201);
  });

  it('muestra 9 ranuras por página en orden de secuencia', async () => {
    const { body } = await albumPage(albumUser, 1).expect(200);

    expect(body.slots).toHaveLength(9);
    expect(body.slots.map((slot: { sequenceNumber: number }) => slot.sequenceNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it('distingue ranuras con cromo de ranuras vacías', async () => {
    const { body } = await albumPage(albumUser, 1).expect(200);

    expect(body.slots[0]).toMatchObject({
      isEmpty: false,
      card: { playerName: 'Jugador 1' },
    });
    expect(body.slots[2]).toMatchObject({ isEmpty: true });
    expect(body.slots[2].card).toBeUndefined();
  });

  it('marca las ranuras que están en la lista de deseos', async () => {
    const { body } = await albumPage(albumUser, 1).expect(200);

    expect(body.slots[1].wishlistEntry).toMatchObject({ priority: 'high', status: 'wanted' });
    expect(body.slots[2].wishlistEntry).toBeUndefined();
  });

  it('la página siguiente continúa la secuencia', async () => {
    const { body } = await albumPage(albumUser, 2).expect(200);

    expect(body.slots[0].sequenceNumber).toBe(10);
    expect(body.slots[0].isEmpty).toBe(false);
    expect(body.currentPage).toBe(2);
    expect(body.totalPages).toBe(3);
  });

  it('la última página solo contiene los números que existen', async () => {
    const { body } = await albumPage(albumUser, 3).expect(200);

    expect(body.slots.map((slot: { sequenceNumber: number }) => slot.sequenceNumber)).toEqual([
      19, 20,
    ]);
  });

  it('incluye la completitud de la colección con 1 decimal', async () => {
    const { body } = await albumPage(albumUser, 1).expect(200);

    expect(body.collectionInfo).toMatchObject({
      id: collection.id,
      name: collection.name,
      totalCards: 20,
      ownedCards: 3,
      completionPercentage: 15,
    });
  });

  it.each([0, 4, -1])('rechaza la página %i, fuera de rango', async (page) => {
    await albumPage(albumUser, page).expect(400);
  });

  it('rechaza una página que no es un número', async () => {
    await request(app)
      .get(`/api/albums/${collection.id}/pages/uno`)
      .set(bearer(albumUser))
      .expect(400);
  });

  it('devuelve 404 si la colección no existe', async () => {
    await request(app)
      .get('/api/albums/00000000-0000-4000-8000-000000000000/pages/1')
      .set(bearer(albumUser))
      .expect(404);
  });

  it('cada usuario ve solo sus cromos en el álbum', async () => {
    const other = await createUser();
    const { body } = await albumPage(other, 1).expect(200);

    expect(body.slots.every((slot: { isEmpty: boolean }) => slot.isEmpty)).toBe(true);
    expect(body.collectionInfo.ownedCards).toBe(0);
  });
});

describe('GET /api/albums/:collectionId/metadata', () => {
  it('devuelve el resumen de la colección', async () => {
    const owner = await createUser();
    await addCard(owner, 3);

    const { body } = await request(app)
      .get(`/api/albums/${collection.id}/metadata`)
      .set(bearer(owner))
      .expect(200);

    expect(body).toMatchObject({ totalCards: 20, ownedCards: 1, completionPercentage: 5 });
  });
});

describe('POST /api/wishlist', () => {
  it('añade el cromo con prioridad media y estado deseado por defecto (Req 12.1)', async () => {
    const owner = await createUser();

    const { body } = await addWish(owner, { sequenceNumber: 7 }).expect(201);

    expect(body.success).toBe(true);
    expect(body.wishlistEntry).toMatchObject({
      sequenceNumber: 7,
      priority: 'medium',
      status: 'wanted',
      collectionName: collection.name,
    });
  });

  it('guarda el estado "necesitado" (Req 5.7)', async () => {
    const owner = await createUser();

    const { body } = await addWish(owner, { sequenceNumber: 7, status: 'needed' }).expect(201);

    expect(body.wishlistEntry.status).toBe('needed');
  });

  it('avisa si ya está en la lista y conserva la entrada existente (Req 12.7)', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 7, priority: 'high' }).expect(201);

    const response = await addWish(owner, { sequenceNumber: 7, priority: 'low' });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain('ya está en tu lista');
    const { body } = await request(app).get('/api/wishlist').set(bearer(owner)).expect(200);
    expect(body.items[0].priority).toBe('high');
  });

  it('rechaza un cromo que ya se posee (Req 12.8)', async () => {
    const owner = await createUser();
    await addCard(owner, 4);

    const response = await addWish(owner, { sequenceNumber: 4 });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain('Ya tienes este cromo');
    await expect(prisma.wishlistItem.count({ where: { userId: owner.id } })).resolves.toBe(0);
  });

  it('rechaza un número fuera de la colección', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 21 }).expect(400);
  });

  it('rechaza una prioridad desconocida', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 1, priority: 'urgente' }).expect(400);
  });

  it('devuelve 404 si la colección no existe', async () => {
    const owner = await createUser();
    await request(app)
      .post('/api/wishlist')
      .set(bearer(owner))
      .send({ collectionId: '00000000-0000-4000-8000-000000000000', sequenceNumber: 1 })
      .expect(404);
  });
});

describe('GET /api/wishlist', () => {
  it('lista las entradas con los datos de su colección', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 1, priority: 'high' }).expect(201);
    await addWish(owner, { sequenceNumber: 2, priority: 'low' }).expect(201);

    const { body } = await request(app).get('/api/wishlist').set(bearer(owner)).expect(200);

    expect(body.totalCount).toBe(2);
    expect(body.items[0]).toMatchObject({ collectionName: collection.name });
  });

  it('filtra por prioridad', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 1, priority: 'high' }).expect(201);
    await addWish(owner, { sequenceNumber: 2, priority: 'low' }).expect(201);

    const { body } = await request(app)
      .get('/api/wishlist?priority=high')
      .set(bearer(owner))
      .expect(200);

    expect(body.items.map((item: { sequenceNumber: number }) => item.sequenceNumber)).toEqual([1]);
  });

  it('no muestra entradas de otros usuarios', async () => {
    const owner = await createUser();
    const other = await createUser();
    await addWish(owner, { sequenceNumber: 1 }).expect(201);

    const { body } = await request(app).get('/api/wishlist').set(bearer(other)).expect(200);

    expect(body.items).toEqual([]);
  });

  it('muestra como máximo 500 elementos pero informa del total (Req 12.2)', async () => {
    const owner = await createUser();
    const big = await createCollection(owner, 600);
    await prisma.wishlistItem.createMany({
      data: Array.from({ length: 501 }, (_, index) => ({
        userId: owner.id,
        collectionId: big.id,
        sequenceNumber: index + 1,
      })),
    });

    const { body } = await request(app).get('/api/wishlist').set(bearer(owner)).expect(200);

    expect(body.items).toHaveLength(500);
    expect(body.totalCount).toBe(501);
  });
});

describe('PUT /api/wishlist/:id', () => {
  it('cambia la prioridad y el estado', async () => {
    const owner = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    const { body } = await request(app)
      .put(`/api/wishlist/${created.wishlistEntry.id}`)
      .set(bearer(owner))
      .send({ priority: 'high', status: 'needed' })
      .expect(200);

    expect(body.wishlistEntry).toMatchObject({ priority: 'high', status: 'needed' });
  });

  it('exige algún cambio', async () => {
    const owner = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    await request(app)
      .put(`/api/wishlist/${created.wishlistEntry.id}`)
      .set(bearer(owner))
      .send({})
      .expect(400);
  });

  it('impide modificar entradas de otro usuario', async () => {
    const owner = await createUser();
    const other = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    await request(app)
      .put(`/api/wishlist/${created.wishlistEntry.id}`)
      .set(bearer(other))
      .send({ priority: 'high' })
      .expect(403);
  });
});

describe('DELETE /api/wishlist/:id', () => {
  it('elimina la entrada', async () => {
    const owner = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    await request(app)
      .delete(`/api/wishlist/${created.wishlistEntry.id}`)
      .set(bearer(owner))
      .expect(200);

    await expect(prisma.wishlistItem.count({ where: { userId: owner.id } })).resolves.toBe(0);
  });

  it('impide eliminar entradas de otro usuario', async () => {
    const owner = await createUser();
    const other = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    await request(app)
      .delete(`/api/wishlist/${created.wishlistEntry.id}`)
      .set(bearer(other))
      .expect(403);
  });
});

describe('GET /api/wishlist/:id/price', () => {
  it('obtiene el precio de mercado del cromo deseado', async () => {
    const owner = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 1 }).expect(201);

    const { body } = await request(app)
      .get(`/api/wishlist/${created.wishlistEntry.id}/price`)
      .set(bearer(owner))
      .expect(200);

    expect(body.prices.currentListings.length).toBeGreaterThan(0);
  });

  it('una vez obtenido, el precio aparece al listar la lista de deseos', async () => {
    const owner = await createUser();
    const { body: created } = await addWish(owner, { sequenceNumber: 9 }).expect(201);
    await request(app)
      .get(`/api/wishlist/${created.wishlistEntry.id}/price`)
      .set(bearer(owner))
      .expect(200);

    const { body } = await request(app).get('/api/wishlist').set(bearer(owner)).expect(200);

    expect(body.items[0].marketPrice).toBeDefined();
  });
});

describe('auto-eliminación al adquirir el cromo (Req 12.3)', () => {
  it('añadir el cromo lo quita de la lista de deseos', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 6 }).expect(201);
    await addWish(owner, { sequenceNumber: 8 }).expect(201);

    await addCard(owner, 6);

    const items = await prisma.wishlistItem.findMany({ where: { userId: owner.id } });
    expect(items.map((item) => item.sequenceNumber)).toEqual([8]);
  });

  it('asignar ese número a un cromo existente también lo quita', async () => {
    const owner = await createUser();
    await addWish(owner, { sequenceNumber: 6 }).expect(201);
    const card = await addCard(owner, 7);

    await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ sequenceNumber: 6 })
      .expect(200);

    await expect(prisma.wishlistItem.count({ where: { userId: owner.id } })).resolves.toBe(0);
  });

  it('no toca la lista de deseos de otros usuarios', async () => {
    const owner = await createUser();
    const other = await createUser();
    await addWish(other, { sequenceNumber: 6 }).expect(201);

    await addCard(owner, 6);

    await expect(prisma.wishlistItem.count({ where: { userId: other.id } })).resolves.toBe(1);
  });
});

describe('GET /api/collections', () => {
  it('lista el catálogo con el progreso del usuario', async () => {
    const owner = await createUser();
    await addCard(owner, 1);

    const { body } = await request(app).get('/api/collections').set(bearer(owner)).expect(200);

    const entry = body.collections.find((item: { id: string }) => item.id === collection.id);
    expect(entry).toMatchObject({ ownedCards: 1, totalCards: 20, completionPercentage: 5 });
  });
});

describe('POST /api/collections', () => {
  it('rechaza una colección repetida', async () => {
    const owner = await createUser();

    const response = await request(app).post('/api/collections').set(bearer(owner)).send({
      name: collection.name.toUpperCase(),
      season: collection.season,
      publisher: 'Panini',
      totalSequenceNumbers: 10,
    });

    expect(response.status).toBe(409);
  });

  it('exige el total de cromos', async () => {
    const owner = await createUser();

    const response = await request(app)
      .post('/api/collections')
      .set(bearer(owner))
      .send({ name: 'Sin total', season: 2024, publisher: 'Panini' });

    expect(response.status).toBe(400);
    expect(response.body.error.details.totalSequenceNumbers).toBeDefined();
  });
});
