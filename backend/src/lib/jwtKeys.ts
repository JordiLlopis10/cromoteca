import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env, isProduction } from '../config/env';
import { logger } from './logger';

export interface JwtKeys {
  privateKey: string;
  publicKey: string;
}

const KEYS_DIR = path.resolve('.keys');

export function generateRsaKeys(): JwtKeys {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

/** Admite PEM con saltos de línea reales o escapados (`\n`), habitual en ficheros .env. */
function normalizePem(value: string): string {
  return value.replace(/\\n/g, '\n');
}

function loadOrCreateDevKeys(): JwtKeys {
  const privatePath = path.join(KEYS_DIR, 'jwt-private.pem');
  const publicPath = path.join(KEYS_DIR, 'jwt-public.pem');

  if (fs.existsSync(privatePath) && fs.existsSync(publicPath)) {
    return {
      privateKey: fs.readFileSync(privatePath, 'utf8'),
      publicKey: fs.readFileSync(publicPath, 'utf8'),
    };
  }

  const keys = generateRsaKeys();
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  fs.writeFileSync(privatePath, keys.privateKey, { mode: 0o600 });
  fs.writeFileSync(publicPath, keys.publicKey);
  logger.info(`Claves JWT de desarrollo generadas en ${KEYS_DIR}`);
  return keys;
}

function resolveKeys(): JwtKeys {
  if (env.JWT_PRIVATE_KEY && env.JWT_PUBLIC_KEY) {
    return {
      privateKey: normalizePem(env.JWT_PRIVATE_KEY),
      publicKey: normalizePem(env.JWT_PUBLIC_KEY),
    };
  }
  if (isProduction) {
    throw new Error('JWT_PRIVATE_KEY y JWT_PUBLIC_KEY son obligatorias en producción');
  }
  return env.NODE_ENV === 'test' ? generateRsaKeys() : loadOrCreateDevKeys();
}

export const jwtKeys = resolveKeys();
