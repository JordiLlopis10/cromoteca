import sharp from 'sharp';
import { withTimeout } from '../lib/async';
import { TimeoutError, ValidationError } from '../lib/errors';
import { logger } from '../lib/logger';
import { storage } from '../storage';
import type { ObjectStorage } from '../storage/types';

export const MAX_IMAGE_SIZE_MB = 10;
export const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
export const THUMBNAIL_SIZE = 300;
export const OPTIMIZED_MAX_DIMENSION = 1920;
export const OPTIMIZED_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_PROCESSING_TIMEOUT_MS = 60_000;

const SUPPORTED_FORMATS = ['jpeg', 'png', 'webp'] as const;
type SupportedFormat = (typeof SUPPORTED_FORMATS)[number];

const MIME_TYPES: Record<SupportedFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const INVALID_FORMAT_MESSAGE = 'Formato no compatible. Formatos admitidos: JPEG, PNG y WEBP';
const CORRUPT_FILE_MESSAGE = 'El archivo de imagen está corrupto o no se puede leer';

export interface ImageUrls {
  original: string;
  thumbnail: string;
  optimized: string;
}

export interface ImageMetadata {
  userId: string;
  cardId: string;
}

function isSupportedFormat(format: string | undefined): format is SupportedFormat {
  return SUPPORTED_FORMATS.includes(format as SupportedFormat);
}

/** Comprueba tamaño y formato leyendo el contenido real, no la extensión del archivo. */
export async function validateImage(file: Buffer): Promise<SupportedFormat> {
  if (file.length > MAX_IMAGE_SIZE_BYTES) {
    throw new ValidationError(`La imagen supera el límite de ${MAX_IMAGE_SIZE_MB} MB`);
  }

  let format: string | undefined;
  try {
    ({ format } = await sharp(file).metadata());
  } catch {
    throw new ValidationError(CORRUPT_FILE_MESSAGE);
  }

  if (!isSupportedFormat(format)) {
    throw new ValidationError(INVALID_FORMAT_MESSAGE);
  }
  return format;
}

export function generateThumbnail(file: Buffer): Promise<Buffer> {
  return sharp(file)
    .rotate() // aplica la orientación EXIF de las fotos hechas con el móvil
    .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, { fit: 'cover', position: 'center' })
    .webp({ quality: 85 })
    .toBuffer();
}

function encodeOptimized(file: Buffer, maxDimension: number, quality: number): Promise<Buffer> {
  return sharp(file)
    .rotate()
    .resize(maxDimension, maxDimension, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();
}

/**
 * Máximo 1920 px y 2 MB (Req 10.4). Si bajar la calidad a 80 no basta, sigue bajando
 * calidad y dimensiones hasta cumplir el límite.
 */
export async function generateOptimized(file: Buffer): Promise<Buffer> {
  const attempts: Array<[maxDimension: number, quality: number]> = [
    [OPTIMIZED_MAX_DIMENSION, 90],
    [OPTIMIZED_MAX_DIMENSION, 80],
    [OPTIMIZED_MAX_DIMENSION, 65],
    [1600, 65],
    [1280, 60],
    [1024, 55],
  ];

  let optimized: Buffer = Buffer.alloc(0);
  for (const [maxDimension, quality] of attempts) {
    optimized = await encodeOptimized(file, maxDimension, quality);
    if (optimized.length <= OPTIMIZED_MAX_BYTES) {
      break;
    }
  }
  return optimized;
}

async function processAndUpload(
  file: Buffer,
  { userId, cardId }: ImageMetadata,
  target: ObjectStorage,
): Promise<ImageUrls> {
  const format = await validateImage(file);

  let thumbnail: Buffer;
  let optimized: Buffer;
  try {
    [thumbnail, optimized] = await Promise.all([generateThumbnail(file), generateOptimized(file)]);
  } catch (error) {
    logger.info('Imagen rechazada al procesarla', { error: String(error) });
    throw new ValidationError(CORRUPT_FILE_MESSAGE);
  }

  const timestamp = Date.now();
  const baseKey = `cards/${userId}/${cardId}`;
  const keys = {
    original: `${baseKey}/original_${timestamp}.${format === 'jpeg' ? 'jpg' : format}`,
    thumbnail: `${baseKey}/thumb_${timestamp}.webp`,
    optimized: `${baseKey}/optimized_${timestamp}.webp`,
  };

  await Promise.all([
    target.put(keys.original, file, MIME_TYPES[format]),
    target.put(keys.thumbnail, thumbnail, 'image/webp'),
    target.put(keys.optimized, optimized, 'image/webp'),
  ]);

  return {
    original: target.urlFor(keys.original),
    thumbnail: target.urlFor(keys.thumbnail),
    optimized: target.urlFor(keys.optimized),
  };
}

export function uploadImage(
  file: Buffer,
  metadata: ImageMetadata,
  target: ObjectStorage = storage,
  timeoutMs: number = IMAGE_PROCESSING_TIMEOUT_MS,
): Promise<ImageUrls> {
  return withTimeout(
    processAndUpload(file, metadata, target),
    timeoutMs,
    () => new TimeoutError('El procesamiento de la imagen ha superado los 60 segundos'),
  );
}

/** Borra las versiones que existan; un fallo aquí no debe impedir borrar el cromo. */
export async function deleteImage(
  urls: Array<string | null | undefined>,
  target: ObjectStorage = storage,
): Promise<void> {
  const keys = urls.flatMap((url) => {
    const key = url ? target.keyFromUrl(url) : null;
    return key ? [key] : [];
  });

  const results = await Promise.allSettled(keys.map((key) => target.delete(key)));
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      logger.warn('No se pudo borrar una imagen', {
        key: keys[index],
        error: String(result.reason),
      });
    }
  });
}
