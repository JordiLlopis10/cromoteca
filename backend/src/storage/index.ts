import path from 'node:path';
import { env } from '../config/env';
import { LocalStorage } from './localStorage';
import { S3Storage } from './s3Storage';
import type { ObjectStorage } from './types';

export const localStorageDirectory = path.resolve(env.LOCAL_STORAGE_DIR);

function createStorage(): ObjectStorage {
  if (env.STORAGE_DRIVER === 'local') {
    return new LocalStorage(localStorageDirectory, env.PUBLIC_API_URL);
  }

  const publicBaseUrl = env.CDN_BASE_URL ?? `${env.S3_ENDPOINT}/${env.S3_BUCKET}`;
  return new S3Storage({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    publicBaseUrl,
  });
}

export const storage = createStorage();
