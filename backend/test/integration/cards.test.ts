import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { Prisma } from '../../src/generated/prisma/client';
import { prisma } from '../../src/lib/prisma';
import { localStorageDirectory, storage } from '../../src/storage';
import {
  bearer,
  cardPayload,
  createCard,
  createCollection,
  createUser,
  makeImage,
  testApp,
  unique,
  type TestUser,
} from '../helpers';

const app = testApp();

let owner: TestUser;
let stranger: TestUser;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([createUser(), createUser()]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});

const fileExists = (url: string) => {
  const key = storage.keyFromUrl(url) as string;
  return fs.access(path.join(localStorageDirectory, key)).then(
    () => true,
    () => false,
  );
};

function attachCard(user: TestUser, payload: Record<string, unknown>) {
  const call = request(app).post('/api/cards').set(bearer(user));
  for (const [field, value] of Object.entries(payload)) {
    void call.field(field, String(value));
  }
  return call;
}

describe('POST /api/cards', () => {
  it('crea un cromo con imagen y genera sus tres versiones', async () => {
    const response = await attachCard(owner, cardPayload()).attach(
      'image',
      await makeImage(600, 900),
      { filename: 'cromo.jpg', contentType: 'image/jpeg' },
    );

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    const { card } = response.body;
    expect(card.playerName).toBe('Cristiano Ronaldo');
    expect(card.purchasePrice).toBe(15);
    await expect(fileExists(card.imageUrl)).resolves.toBe(true);
    await expect(fileExists(card.thumbnailUrl)).resolves.toBe(true);
    await expect(fileExists(card.optimizedUrl)).resolves.toBe(true);
  });

  it('crea un cromo sin imagen', async () => {
    const card = await createCard(owner);
    expect(card.imageUrl).toBeNull();
    expect(card.thumbnailUrl).toBeNull();
  });

  it('rechaza peticiones sin autenticar', async () => {
    const response = await request(app).post('/api/cards').send({ playerName: 'Test' });
    expect(response.status).toBe(401);
  });

  it('indica los atributos que faltan', async () => {
    const response = await request(app)
      .post('/api/cards')
      .set(bearer(owner))
      .send({ playerName: 'Solo el nombre' });

    expect(response.status).toBe(400);
    expect(response.body.error.category).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('team');
    expect(response.body.error.details.team).toBeDefined();
  });

  it('rechaza HTML en los nombres', async () => {
    const response = await request(app)
      .post('/api/cards')
      .set(bearer(owner))
      .send(cardPayload({ playerName: '<script>alert("XSS")</script>' }));

    expect(response.status).toBe(400);
  });

  it('guarda 0.00 como coste de sobre si no se indica (Req 6.4)', async () => {
    const card = await createCard(owner, {
      acquisitionSource: 'pack_opening',
      purchasePrice: undefined,
    });

    expect(card.packCost).toBe(0);
    expect(card.purchasePrice).toBeNull();
  });

  it('guarda el coste del sobre si se indica y no el precio de compra', async () => {
    const card = await createCard(owner, {
      acquisitionSource: 'pack_opening',
      purchasePrice: 99,
      packCost: 1.5,
    });

    expect(card.packCost).toBe(1.5);
    expect(card.purchasePrice).toBeNull();
  });

  describe('imágenes', () => {
    it('rechaza un formato no compatible', async () => {
      const response = await attachCard(owner, cardPayload()).attach(
        'image',
        Buffer.from('GIF89a'),
        { filename: 'a.gif', contentType: 'image/gif' },
      );

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/corrupto|JPEG/);
    });

    it('rechaza imágenes de más de 10 MB indicando el límite', async () => {
      const response = await attachCard(owner, cardPayload()).attach(
        'image',
        Buffer.alloc(10 * 1024 * 1024 + 1),
        { filename: 'enorme.jpg', contentType: 'image/jpeg' },
      );

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('10 MB');
    });

    it('no deja nada a medias si la imagen es inválida', async () => {
      const collectionName = unique('Sin Imagen');
      await attachCard(owner, cardPayload({ collectionName })).attach(
        'image',
        Buffer.from('corrupto'),
        { filename: 'a.jpg', contentType: 'image/jpeg' },
      );

      await expect(prisma.card.count({ where: { collectionName } })).resolves.toBe(0);
      await expect(prisma.collection.count({ where: { name: collectionName } })).resolves.toBe(0);
    });
  });

  describe('colecciones', () => {
    it('da de alta la colección si no existe', async () => {
      const collectionName = unique('Topps Chrome');
      const card = await createCard(owner, { collectionName });

      const collection = await prisma.collection.findUniqueOrThrow({
        where: { id: card.collectionId },
      });
      expect(collection.name).toBe(collectionName);
      expect(collection.publisher).toBe('Topps');
    });

    it('reutiliza la colección existente aunque cambien las mayúsculas', async () => {
      const collectionName = unique('Panini Adrenalyn');
      const first = await createCard(owner, {
        collectionName,
        sequenceNumber: 1,
        totalSequenceNumbers: 50,
      });
      const second = await createCard(owner, {
        collectionName: collectionName.toUpperCase(),
        sequenceNumber: 2,
      });

      expect(second.collectionId).toBe(first.collectionId);
      expect(second.collectionName).toBe(collectionName);
    });

    it('un número mayor que el total no deja una colección huérfana', async () => {
      const collectionName = unique('Huerfana');

      await request(app)
        .post('/api/cards')
        .set(bearer(owner))
        .send(cardPayload({ collectionName, sequenceNumber: 20, totalSequenceNumbers: 10 }))
        .expect(400);

      await expect(prisma.collection.count({ where: { name: collectionName } })).resolves.toBe(0);
    });

    it('dos altas simultáneas de una colección nueva no fallan', async () => {
      const collectionName = unique('Simultanea');
      const payload = (sequenceNumber: number) =>
        cardPayload({ collectionName, sequenceNumber, totalSequenceNumbers: 20 });

      const responses = await Promise.all([
        request(app).post('/api/cards').set(bearer(owner)).send(payload(1)),
        request(app).post('/api/cards').set(bearer(owner)).send(payload(2)),
      ]);

      expect(responses.map((response) => response.status)).toEqual([201, 201]);
      expect(responses[0]?.body.card.collectionId).toBe(responses[1]?.body.card.collectionId);
    });

    it('rechaza un número de secuencia mayor que el total de la colección', async () => {
      const collection = await createCollection(owner, 10);

      const response = await request(app)
        .post('/api/cards')
        .set(bearer(owner))
        .send(
          cardPayload({
            collectionName: collection.name,
            season: collection.season,
            sequenceNumber: 11,
          }),
        );

      expect(response.status).toBe(400);
      expect(response.body.error.details.sequenceNumber).toBeDefined();
    });
  });

  describe('duplicados', () => {
    it('rechaza el mismo número en la misma colección', async () => {
      const collectionName = unique('Duplicados');
      await createCard(owner, { collectionName, sequenceNumber: 1 });

      const response = await request(app)
        .post('/api/cards')
        .set(bearer(owner))
        .send(cardPayload({ collectionName, sequenceNumber: 1, playerName: 'Otro Jugador' }));

      expect(response.status).toBe(409);
      expect(response.body.error.category).toBe('DUPLICATE_ERROR');
    });

    it('rechaza el mismo jugador, equipo, temporada y colección sin número', async () => {
      const collectionName = unique('Duplicados');
      await createCard(owner, { collectionName, playerName: 'Lamine Yamal' });

      const response = await request(app)
        .post('/api/cards')
        .set(bearer(owner))
        .send(cardPayload({ collectionName, playerName: 'LAMINE YAMAL' }));

      expect(response.status).toBe(409);
    });

    it('permite dos cromos numerados del mismo jugador en una colección', async () => {
      const collectionName = unique('Variantes');
      await createCard(owner, { collectionName, sequenceNumber: 1, totalSequenceNumbers: 20 });
      await createCard(owner, { collectionName, sequenceNumber: 2 });
    });

    it('dos usuarios pueden tener el mismo cromo', async () => {
      const collectionName = unique('Compartida');
      await createCard(owner, { collectionName, sequenceNumber: 1 });
      await createCard(stranger, { collectionName, sequenceNumber: 1 });
    });

    it('si dos altas iguales llegan a la vez, una falla como duplicado', async () => {
      const collectionName = unique('Carrera');
      await createCard(owner, { collectionName, sequenceNumber: 1, totalSequenceNumbers: 20 });
      const payload = cardPayload({ collectionName, sequenceNumber: 2 });

      const responses = await Promise.all([
        request(app).post('/api/cards').set(bearer(owner)).send(payload),
        request(app).post('/api/cards').set(bearer(owner)).send(payload),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    });
  });

  describe('persistencia', () => {
    function failingTransaction(failures: number) {
      const realTransaction = prisma.$transaction.bind(prisma);
      let calls = 0;
      return jest.spyOn(prisma, '$transaction').mockImplementation(((...args: unknown[]) => {
        calls += 1;
        if (calls <= failures) return Promise.reject(new Error('conexión perdida'));
        return (realTransaction as (...a: unknown[]) => unknown)(...args);
      }) as never);
    }

    it('reintenta la escritura si la base de datos falla (Req 8.4)', async () => {
      const transaction = failingTransaction(2);

      await createCard(owner);

      expect(transaction).toHaveBeenCalledTimes(3);
    });

    it('tras agotar los reintentos informa del fallo de persistencia (Req 8.5)', async () => {
      const transaction = failingTransaction(10);

      const response = await request(app).post('/api/cards').set(bearer(owner)).send(cardPayload());

      expect(transaction).toHaveBeenCalledTimes(4);
      expect(response.status).toBe(500);
      expect(response.body.error.category).toBe('DATABASE_ERROR');
    });

    it('borra las imágenes subidas si no se puede guardar el cromo', async () => {
      failingTransaction(10);
      const collectionName = unique('Sin Huerfanos');
      const before = await fs
        .readdir(path.join(localStorageDirectory, 'cards', owner.id))
        .catch((): string[] => []);

      await attachCard(owner, cardPayload({ collectionName })).attach(
        'image',
        await makeImage(50, 50),
        { filename: 'a.jpg', contentType: 'image/jpeg' },
      );

      const directories = await fs
        .readdir(path.join(localStorageDirectory, 'cards', owner.id))
        .catch(() => []);
      const added = directories.filter((directory) => !before.includes(directory));
      for (const directory of added) {
        await expect(
          fs.readdir(path.join(localStorageDirectory, 'cards', owner.id, directory)),
        ).resolves.toEqual([]);
      }
    });

    it('no reintenta un duplicado', async () => {
      const collectionName = unique('Sin Reintentos');
      await createCard(owner, { collectionName, sequenceNumber: 1 });
      const transaction = jest.spyOn(prisma, '$transaction');

      await request(app)
        .post('/api/cards')
        .set(bearer(owner))
        .send(cardPayload({ collectionName, sequenceNumber: 1 }))
        .expect(409);

      expect(transaction).not.toHaveBeenCalled();
    });
  });
});

describe('GET /api/cards/:id', () => {
  it('devuelve el cromo a su dueño', async () => {
    const card = await createCard(owner);

    const response = await request(app).get(`/api/cards/${card.id}`).set(bearer(owner));

    expect(response.status).toBe(200);
    expect(response.body.card.id).toBe(card.id);
  });

  it('impide acceder a cromos de otro usuario', async () => {
    const card = await createCard(owner);

    const response = await request(app).get(`/api/cards/${card.id}`).set(bearer(stranger));

    expect(response.status).toBe(403);
    expect(response.body.error.category).toBe('AUTHORIZATION_ERROR');
  });

  it('devuelve 404 si no existe', async () => {
    await request(app)
      .get('/api/cards/00000000-0000-4000-8000-000000000000')
      .set(bearer(owner))
      .expect(404);
  });

  it('rechaza un identificador mal formado', async () => {
    await request(app).get('/api/cards/no-es-un-uuid').set(bearer(owner)).expect(400);
  });
});

describe('PUT /api/cards/:id', () => {
  it('actualiza solo los campos enviados y conserva el resto', async () => {
    const card = await createCard(owner, { sequenceNumber: 3, totalSequenceNumbers: 10 });

    const response = await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ team: 'Portugal' });

    expect(response.status).toBe(200);
    expect(response.body.card).toMatchObject({
      team: 'Portugal',
      playerName: 'Cristiano Ronaldo',
      sequenceNumber: 3,
      purchasePrice: 15,
    });
    expect(new Date(response.body.card.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(String(card.updatedAt)).getTime(),
    );
  });

  it('aplica las mismas validaciones que al crear', async () => {
    const card = await createCard(owner);

    const response = await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ playerName: 'A'.repeat(101) });

    expect(response.status).toBe(400);
  });

  it('pasar a apertura de sobre borra el precio de compra', async () => {
    const card = await createCard(owner);

    const response = await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ acquisitionSource: 'pack_opening', packCost: 2 });

    expect(response.body.card).toMatchObject({ purchasePrice: null, packCost: 2 });
  });

  it('exige precio al pasar de apertura de sobre a comprado', async () => {
    const card = await createCard(owner, {
      acquisitionSource: 'pack_opening',
      purchasePrice: undefined,
    });

    const response = await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ acquisitionSource: 'purchased' });

    expect(response.status).toBe(400);
    expect(response.body.error.details.purchasePrice).toBeDefined();
  });

  it('permite quitar el número de secuencia', async () => {
    const card = await createCard(owner, { sequenceNumber: 3, totalSequenceNumbers: 10 });

    const response = await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ sequenceNumber: null });

    expect(response.body.card.sequenceNumber).toBeNull();
  });

  it('un cromo no choca consigo mismo como duplicado', async () => {
    const card = await createCard(owner, { sequenceNumber: 3, totalSequenceNumbers: 10 });

    await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ sequenceNumber: 3, purchasePrice: 20 })
      .expect(200);
  });

  it('detecta duplicados al cambiar el número', async () => {
    const collectionName = unique('Editar');
    await createCard(owner, { collectionName, sequenceNumber: 1, totalSequenceNumbers: 10 });
    const card = await createCard(owner, { collectionName, sequenceNumber: 2 });

    await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(owner))
      .send({ sequenceNumber: 1 })
      .expect(409);
  });

  it('impide editar cromos de otro usuario', async () => {
    const card = await createCard(owner);

    await request(app)
      .put(`/api/cards/${card.id}`)
      .set(bearer(stranger))
      .send({ team: 'Hackeado' })
      .expect(403);
  });
});

describe('POST /api/cards/:id/image', () => {
  it('añade una imagen a un cromo que no la tenía', async () => {
    const card = await createCard(owner);

    const response = await request(app)
      .post(`/api/cards/${card.id}/image`)
      .set(bearer(owner))
      .attach('image', await makeImage(100, 100, 'webp'), {
        filename: 'a.webp',
        contentType: 'image/webp',
      });

    expect(response.status).toBe(200);
    await expect(fileExists(response.body.card.thumbnailUrl)).resolves.toBe(true);
  });

  it('sustituye la imagen anterior y borra sus archivos', async () => {
    const created = await attachCard(owner, cardPayload()).attach(
      'image',
      await makeImage(100, 100),
      { filename: 'a.jpg', contentType: 'image/jpeg' },
    );
    const { id, thumbnailUrl: oldThumbnail } = created.body.card;
    await new Promise((resolve) => setTimeout(resolve, 5));

    const response = await request(app)
      .post(`/api/cards/${id}/image`)
      .set(bearer(owner))
      .attach('image', await makeImage(120, 120), {
        filename: 'b.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.body.card.thumbnailUrl).not.toBe(oldThumbnail);
    await expect(fileExists(oldThumbnail)).resolves.toBe(false);
    await expect(fileExists(response.body.card.thumbnailUrl)).resolves.toBe(true);
  });

  it('exige un archivo', async () => {
    const card = await createCard(owner);
    await request(app).post(`/api/cards/${card.id}/image`).set(bearer(owner)).expect(400);
  });
});

describe('DELETE /api/cards/:id', () => {
  it('borra el cromo y sus imágenes', async () => {
    const created = await attachCard(owner, cardPayload()).attach(
      'image',
      await makeImage(100, 100),
      { filename: 'a.jpg', contentType: 'image/jpeg' },
    );
    const { id, imageUrl, thumbnailUrl, optimizedUrl } = created.body.card;

    await request(app).delete(`/api/cards/${id}`).set(bearer(owner)).expect(200);

    await request(app).get(`/api/cards/${id}`).set(bearer(owner)).expect(404);
    await expect(fileExists(imageUrl)).resolves.toBe(false);
    await expect(fileExists(thumbnailUrl)).resolves.toBe(false);
    await expect(fileExists(optimizedUrl)).resolves.toBe(false);
  });

  it('impide borrar cromos de otro usuario', async () => {
    const card = await createCard(owner);

    await request(app).delete(`/api/cards/${card.id}`).set(bearer(stranger)).expect(403);
    await request(app).get(`/api/cards/${card.id}`).set(bearer(owner)).expect(200);
  });
});

describe('GET /api/cards', () => {
  let user: TestUser;
  let collectionId: string;
  const collectionName = unique('Listado');

  beforeAll(async () => {
    user = await createUser();
    const first = await createCard(user, {
      collectionName,
      sequenceNumber: 2,
      totalSequenceNumbers: 10,
      playerName: 'Bellingham',
      team: 'Real Madrid',
    });
    collectionId = first.collectionId;
    await createCard(user, {
      collectionName,
      sequenceNumber: 1,
      playerName: 'Vinicius',
      team: 'Real Madrid',
    });
    await createCard(user, { playerName: 'Pedri', team: 'Barcelona', season: 2023 });
  });

  it('solo devuelve los cromos del usuario, los últimos primero', async () => {
    const response = await request(app).get('/api/cards').set(bearer(user));

    expect(response.status).toBe(200);
    expect(response.body.cards.map((card: { playerName: string }) => card.playerName)).toEqual([
      'Pedri',
      'Vinicius',
      'Bellingham',
    ]);
    expect(response.body.pagination).toEqual({ currentPage: 1, totalPages: 1, totalCount: 3 });
  });

  it('pagina los resultados', async () => {
    const response = await request(app).get('/api/cards?page=2&limit=2').set(bearer(user));

    expect(response.body.cards).toHaveLength(1);
    expect(response.body.pagination).toEqual({ currentPage: 2, totalPages: 2, totalCount: 3 });
  });

  it('rechaza un límite superior a 100', async () => {
    await request(app).get('/api/cards?limit=101').set(bearer(user)).expect(400);
  });

  it('dentro de una colección ordena por número de secuencia', async () => {
    const response = await request(app)
      .get(`/api/cards?collectionId=${collectionId}`)
      .set(bearer(user));

    expect(
      response.body.cards.map((card: { sequenceNumber: number }) => card.sequenceNumber),
    ).toEqual([1, 2]);
  });

  it.each([
    ['season=2023', ['Pedri']],
    ['team=real', ['Vinicius', 'Bellingham']],
    ['player=belling', ['Bellingham']],
  ])('filtra por %s', async (query, expected) => {
    const response = await request(app).get(`/api/cards?${query}`).set(bearer(user));

    expect(response.body.cards.map((card: { playerName: string }) => card.playerName)).toEqual(
      expected,
    );
  });
});

describe('GET /api/cards/grouped', () => {
  let user: TestUser;
  const collectionName = unique('Grupos');
  let emptyCollection: { id: string };

  beforeAll(async () => {
    user = await createUser();
    emptyCollection = await createCollection(user, 10, 2019);
    await createCard(user, {
      collectionName,
      playerName: 'Zidane',
      team: 'Francia',
      season: 2002,
      sequenceNumber: 1,
      totalSequenceNumbers: 10,
    });
    await createCard(user, {
      collectionName,
      playerName: 'Ádám Szalai',
      team: 'Francia',
      season: 2002,
      sequenceNumber: 2,
    });
    await createCard(user, {
      playerName: 'Bale',
      team: 'Gales',
      season: 2016,
      collectionName: unique('Otra'),
    });
  });

  const grouped = (by: string) => request(app).get(`/api/cards/grouped?by=${by}`).set(bearer(user));

  it('agrupa por equipo con su conteo y encabezado', async () => {
    const { body } = await grouped('team').expect(200);

    expect(
      body.groups.map((group: { label: string; count: number }) => [group.label, group.count]),
    ).toEqual([
      ['Francia', 2],
      ['Gales', 1],
    ]);
  });

  it('ordena alfabéticamente dentro de cada grupo, teniendo en cuenta los acentos', async () => {
    const { body } = await grouped('team').expect(200);

    expect(body.groups[0].cards.map((card: { playerName: string }) => card.playerName)).toEqual([
      'Ádám Szalai',
      'Zidane',
    ]);
  });

  it('agrupa por jugador', async () => {
    const { body } = await grouped('player').expect(200);
    expect(body.groups).toHaveLength(3);
  });

  it('agrupa por temporada', async () => {
    const { body } = await grouped('season').expect(200);
    const labels = body.groups.map((group: { label: string }) => group.label);

    expect(labels).toEqual(expect.arrayContaining(['2016', '2002']));
    expect(labels.indexOf('2016')).toBeLessThan(labels.indexOf('2002'));
  });

  it('muestra con conteo 0 las colecciones sin cromos (Req 7.9)', async () => {
    const { body } = await grouped('collection').expect(200);

    const empty = body.groups.find((group: { key: string }) => group.key === emptyCollection.id);
    expect(empty).toMatchObject({ count: 0, cards: [] });
  });

  it('rechaza una categoría desconocida', async () => {
    await grouped('color').expect(400);
  });
});

describe('integridad en la base de datos', () => {
  it('rechaza un cromo comprado sin precio', async () => {
    const card = await createCard(owner);

    await expect(
      prisma.card.update({ where: { id: card.id }, data: { purchasePrice: null } }),
    ).rejects.toThrow();
  });

  it('admite un coste de sobre de 0 pero no negativo', async () => {
    const card = await createCard(owner, {
      acquisitionSource: 'pack_opening',
      purchasePrice: undefined,
    });

    await expect(
      prisma.card.update({ where: { id: card.id }, data: { packCost: new Prisma.Decimal(-1) } }),
    ).rejects.toThrow();
  });

  it('borrar un usuario borra sus cromos (Req 8.10)', async () => {
    const user = await createUser();
    const card = await createCard(user);

    await prisma.user.delete({ where: { id: user.id } });

    await expect(prisma.card.findUnique({ where: { id: card.id } })).resolves.toBeNull();
  });

  it('no se puede crear un cromo sin usuario válido', async () => {
    const card = await createCard(owner);

    await expect(
      prisma.card.update({
        where: { id: card.id },
        data: { userId: '00000000-0000-4000-8000-000000000000' },
      }),
    ).rejects.toThrow();
  });
});
