import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { TimeoutError, ValidationError } from '../../src/lib/errors';
import {
  deleteImage,
  generateOptimized,
  generateThumbnail,
  MAX_IMAGE_SIZE_BYTES,
  OPTIMIZED_MAX_BYTES,
  uploadImage,
  validateImage,
} from '../../src/services/image.service';
import type { ObjectStorage } from '../../src/storage/types';
import { makeImage } from '../helpers';

function fakeStorage(overrides: Partial<ObjectStorage> = {}) {
  const put = jest.fn<Promise<void>, [string, Buffer, string]>().mockResolvedValue();
  const remove = jest.fn<Promise<void>, [string]>().mockResolvedValue();
  const storage: ObjectStorage = {
    put,
    delete: remove,
    urlFor: (key) => `https://cdn.test/${key}`,
    keyFromUrl: (url) =>
      url.startsWith('https://cdn.test/') ? url.slice('https://cdn.test/'.length) : null,
    ...overrides,
  };
  return { storage, put, remove };
}

/** Ruido aleatorio: se comprime mal y sirve para superar los 2 MB. */
function noisyImage(width: number, height: number): Promise<Buffer> {
  return sharp(randomBytes(width * height * 3), { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 1 })
    .toBuffer();
}

const metadata = { userId: 'user-1', cardId: 'card-1' };

describe('validateImage', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('acepta %s', async (format) => {
    await expect(validateImage(await makeImage(40, 40, format))).resolves.toBe(format);
  });

  it('rechaza formatos no compatibles aunque sean imágenes válidas', async () => {
    const gif = await sharp({
      create: { width: 10, height: 10, channels: 3, background: 'red' },
    })
      .gif()
      .toBuffer();

    await expect(validateImage(gif)).rejects.toThrow('JPEG, PNG y WEBP');
  });

  it('detecta archivos que no son imágenes', async () => {
    await expect(validateImage(Buffer.from('esto no es una imagen'))).rejects.toThrow('corrupto');
  });

  it('rechaza archivos de más de 10 MB', async () => {
    const tooLarge = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1);
    await expect(validateImage(tooLarge)).rejects.toThrow('10 MB');
  });

  it('acepta un archivo de exactamente 10 MB si es una imagen válida', async () => {
    const image = await makeImage(40, 40);
    const exact = Buffer.concat([image, Buffer.alloc(MAX_IMAGE_SIZE_BYTES - image.length)]);
    await expect(validateImage(exact)).resolves.toBe('jpeg');
  });
});

describe('generateThumbnail', () => {
  it('genera una miniatura WEBP de 300x300', async () => {
    const thumbnail = await generateThumbnail(await makeImage(800, 1200));
    const info = await sharp(thumbnail).metadata();

    expect(info.format).toBe('webp');
    expect(info.width).toBe(300);
    expect(info.height).toBe(300);
  });
});

describe('generateOptimized', () => {
  it('limita el borde más largo a 1920 píxeles', async () => {
    const optimized = await generateOptimized(await makeImage(4000, 3000));
    const info = await sharp(optimized).metadata();

    expect(info.format).toBe('webp');
    expect(info.width).toBe(1920);
    expect(info.height).toBe(1440);
  });

  it('no amplía imágenes pequeñas ni arrastra el tamaño de la miniatura', async () => {
    const source = await makeImage(500, 700);
    await generateThumbnail(source);

    const info = await sharp(await generateOptimized(source)).metadata();

    expect(info.width).toBe(500);
    expect(info.height).toBe(700);
  });

  it('deja por debajo de 2 MB incluso una imagen que comprime muy mal', async () => {
    const source = await noisyImage(1800, 1800);

    const optimized = await generateOptimized(source);

    expect(optimized.length).toBeLessThanOrEqual(OPTIMIZED_MAX_BYTES);
  });
});

describe('uploadImage', () => {
  it('sube las tres versiones y devuelve sus URLs', async () => {
    const { storage, put } = fakeStorage();

    const urls = await uploadImage(await makeImage(600, 900), metadata, storage);

    expect(put).toHaveBeenCalledTimes(3);
    expect(urls.original).toMatch(
      /^https:\/\/cdn\.test\/cards\/user-1\/card-1\/original_\d+\.jpg$/,
    );
    expect(urls.thumbnail).toMatch(/thumb_\d+\.webp$/);
    expect(urls.optimized).toMatch(/optimized_\d+\.webp$/);
  });

  it('conserva el tipo real del original y usa WEBP en el resto', async () => {
    const { storage, put } = fakeStorage();

    await uploadImage(await makeImage(100, 100, 'png'), metadata, storage);

    const contentTypes = put.mock.calls.map(([, , contentType]) => contentType).sort();
    expect(contentTypes).toEqual(['image/png', 'image/webp', 'image/webp']);
  });

  it('rechaza una imagen truncada al procesarla', async () => {
    const { storage, put } = fakeStorage();
    const image = await makeImage(800, 800);

    await expect(
      uploadImage(image.subarray(0, Math.floor(image.length / 2)), metadata, storage),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(put).not.toHaveBeenCalled();
  });

  it('agota el tiempo si el procesamiento supera el límite', async () => {
    const { storage } = fakeStorage({ put: () => new Promise(() => undefined) });

    await expect(
      uploadImage(await makeImage(50, 50), metadata, storage, 20),
    ).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe('deleteImage', () => {
  it('borra las versiones existentes e ignora las vacías', async () => {
    const { storage, remove } = fakeStorage();

    await deleteImage(['https://cdn.test/a.jpg', null, 'https://cdn.test/b.webp'], storage);

    expect(remove.mock.calls.flat().sort()).toEqual(['a.jpg', 'b.webp']);
  });

  it('un fallo al borrar no se propaga', async () => {
    const { storage } = fakeStorage({ delete: () => Promise.reject(new Error('no existe')) });

    await expect(deleteImage(['https://cdn.test/a.jpg'], storage)).resolves.toBeUndefined();
  });

  it('ignora las URLs que no pertenecen al almacenamiento', async () => {
    const { storage, remove } = fakeStorage();

    await deleteImage(['https://otro.test/a.jpg'], storage);

    expect(remove).not.toHaveBeenCalled();
  });
});
