import request from 'supertest';
import { prisma } from '../../src/lib/prisma';
import {
  normalizePlayerName,
  setPlayerPhotoProvider,
  type PlayerPhotoProvider,
} from '../../src/services/player-photo.service';
import {
  bearer,
  createCard,
  createCollection,
  createUser,
  makeImage,
  testApp,
  unique,
  type TestUser,
} from '../helpers';

const app = testApp();

let user: TestUser;

beforeAll(async () => {
  user = await createUser();
});

afterEach(() => {
  setPlayerPhotoProvider(null);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('portada del álbum', () => {
  it('se sube, aparece en el catálogo y se puede quitar', async () => {
    const collection = await createCollection(user, 18);

    const { body } = await request(app)
      .put(`/api/collections/${collection.id}/cover`)
      .set(bearer(user))
      .attach('image', await makeImage(900, 1200), 'portada.jpg')
      .expect(200);

    expect(body.collection.coverUrl).toMatch(/\/collections\/.+\/cover_\d+\.webp$/);
    expect(body.collection.coverThumbnailUrl).toMatch(/cover_thumb_\d+\.webp$/);

    const list = await request(app).get('/api/collections').set(bearer(user)).expect(200);
    const listed = list.body.collections.find((c: { id: string }) => c.id === collection.id);
    expect(listed.coverUrl).toBe(body.collection.coverUrl);

    const removed = await request(app)
      .delete(`/api/collections/${collection.id}/cover`)
      .set(bearer(user))
      .expect(200);
    expect(removed.body.collection.coverUrl).toBeNull();
  });

  it('exige una imagen válida', async () => {
    const collection = await createCollection(user, 18);

    await request(app).put(`/api/collections/${collection.id}/cover`).set(bearer(user)).expect(400);
    await request(app)
      .put(`/api/collections/${collection.id}/cover`)
      .set(bearer(user))
      .attach('image', Buffer.from('no es una imagen'), 'portada.jpg')
      .expect(400);
  });

  it('responde 404 si la colección no existe', async () => {
    await request(app)
      .put('/api/collections/00000000-0000-4000-8000-000000000000/cover')
      .set(bearer(user))
      .attach('image', await makeImage(100, 100), 'portada.jpg')
      .expect(404);
  });
});

describe('jugadores destacados de cada álbum', () => {
  it('incluye hasta 3 jugadores distintos del usuario, por número', async () => {
    const owner = await createUser();
    const collection = await createCollection(owner, 30);
    const add = (sequenceNumber: number, playerName: string) =>
      createCard(owner, {
        collectionName: collection.name,
        season: collection.season,
        sequenceNumber,
        playerName,
        team: 'Barcelona',
      });
    await add(9, 'Pedri');
    await add(2, 'Gavi');
    await add(5, 'Pedri');
    await add(7, 'Raphinha');
    await add(12, 'Lamine Yamal');

    const { body } = await request(app).get('/api/collections').set(bearer(owner)).expect(200);
    const listed = body.collections.find((c: { id: string }) => c.id === collection.id);

    expect(listed.featuredPlayers).toEqual([
      { playerName: 'Gavi', team: 'Barcelona', imageUrl: null },
      { playerName: 'Pedri', team: 'Barcelona', imageUrl: null },
      { playerName: 'Raphinha', team: 'Barcelona', imageUrl: null },
    ]);

    // Otro usuario no ve los cromos de este.
    const other = await request(app).get('/api/collections').set(bearer(user)).expect(200);
    expect(
      other.body.collections.find((c: { id: string }) => c.id === collection.id).featuredPlayers,
    ).toEqual([]);
  });

  it('usa la foto del cromo si el usuario la subió', async () => {
    const owner = await createUser();
    const collectionName = unique('Panini Fotos');
    await request(app)
      .post('/api/cards')
      .set(bearer(owner))
      .field('playerName', 'Pedri')
      .field('team', 'Barcelona')
      .field('season', '2024')
      .field('collectionName', collectionName)
      .field('acquisitionSource', 'pack_opening')
      .field('sequenceNumber', '1')
      .field('totalSequenceNumbers', '18')
      .attach('image', await makeImage(500, 700), 'pedri.jpg')
      .expect(201)
      .expect(({ body }) => {
        expect(body.card.previewUrl).toMatch(/preview_\d+\.webp$/);
      });

    const { body } = await request(app).get('/api/collections').set(bearer(owner)).expect(200);
    const listed = body.collections.find((c: { name: string }) => c.name === collectionName);
    expect(listed.featuredPlayers[0].imageUrl).toMatch(/preview_\d+\.webp$/);
  });
});

describe('GET /api/players/photo', () => {
  function fakeProvider(found = true) {
    const provider: PlayerPhotoProvider = {
      name: 'wikipedia',
      find: jest.fn(async () =>
        found
          ? {
              downloadUrl: 'https://upload.wikimedia.org/foto.jpg',
              sourceUrl: 'https://commons.wikimedia.org/wiki/File:foto.jpg',
              author: 'Autora',
              license: 'CC BY-SA 4.0',
              licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
            }
          : null,
      ),
      download: jest.fn(async () => makeImage(800, 1000)),
    };
    setPlayerPhotoProvider(provider);
    return provider;
  }

  const photoOf = (name: string) =>
    request(app).get('/api/players/photo').query({ name }).set(bearer(user));

  it('exige sesión y un nombre', async () => {
    await request(app).get('/api/players/photo').query({ name: 'Pedri' }).expect(401);
    await request(app).get('/api/players/photo').set(bearer(user)).expect(400);
  });

  it('sin proveedor responde sin foto', async () => {
    const { body } = await photoOf(unique('Jugador')).expect(200);
    expect(body).toEqual({ photo: null });
  });

  it('descarga la foto una vez y después la sirve guardada', async () => {
    const provider = fakeProvider();
    const name = unique('Jugadora');

    const [first, second] = await Promise.all([photoOf(name), photoOf(name)]);
    expect(first.status).toBe(200);
    expect(first.body.photo).toMatchObject({
      playerName: name,
      source: 'wikipedia',
      author: 'Autora',
      license: 'CC BY-SA 4.0',
    });
    expect(first.body.photo.url).toMatch(/\/players\/\w+_\d+\.webp$/);
    expect(second.body.photo.url).toBe(first.body.photo.url);

    // Con otra grafía del mismo nombre ya no se consulta al proveedor.
    const third = await photoOf(name.toUpperCase()).expect(200);
    expect(third.body.photo.url).toBe(first.body.photo.url);
    expect(provider.find).toHaveBeenCalledTimes(1);
    expect(provider.download).toHaveBeenCalledTimes(1);
  });

  it('recuerda las búsquedas sin resultado', async () => {
    const provider = fakeProvider(false);
    const name = unique('Desconocido');

    await photoOf(name).expect(200, { photo: null });
    await photoOf(name).expect(200, { photo: null });

    expect(provider.find).toHaveBeenCalledTimes(1);
    const row = await prisma.playerPhoto.findUnique({
      where: { nameKey: normalizePlayerName(name) },
    });
    expect(row?.status).toBe('not_found');
  });

  it('un fallo de red no se recuerda', async () => {
    const provider = fakeProvider();
    (provider.find as jest.Mock).mockRejectedValueOnce(new Error('sin red'));
    const name = unique('Intermitente');

    await photoOf(name).expect(200, { photo: null });
    const retry = await photoOf(name).expect(200);

    expect(retry.body.photo).not.toBeNull();
    expect(provider.find).toHaveBeenCalledTimes(2);
  });
});
