import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { jwtKeys } from '../lib/jwtKeys';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';

/** Ventana fija de 24 h desde la creación, sin renovación por actividad (Req 13.7). */
export const SESSION_TTL_SECONDS = 24 * 60 * 60;

export interface Session {
  userId: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

export interface SessionToken {
  token: string;
  expiresAt: Date;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const redisKey = (tokenHash: string) => `session:${tokenHash}`;

async function cacheSession(tokenHash: string, session: Session): Promise<void> {
  const ttl = Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000);
  if (ttl <= 0) return;
  try {
    await redis.set(redisKey(tokenHash), JSON.stringify(session), 'EX', ttl);
  } catch (error) {
    // PostgreSQL sigue siendo la fuente de verdad: la caché es solo una optimización.
    logger.warn('No se pudo cachear la sesión en Redis', { error: String(error) });
  }
}

async function readCachedSession(tokenHash: string): Promise<Session | null> {
  try {
    const cached = await redis.get(redisKey(tokenHash));
    return cached ? (JSON.parse(cached) as Session) : null;
  } catch (error) {
    logger.warn('No se pudo leer la sesión de Redis', { error: String(error) });
    return null;
  }
}

export async function createSession(user: { id: string; email: string }): Promise<SessionToken> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  const token = jwt.sign({ email: user.email }, jwtKeys.privateKey, {
    algorithm: 'RS256',
    subject: user.id,
    jwtid: randomUUID(),
    expiresIn: SESSION_TTL_SECONDS,
  });
  const tokenHash = hashToken(token);

  await prisma.session.create({
    data: { userId: user.id, tokenHash, createdAt: now, expiresAt },
  });
  await cacheSession(tokenHash, {
    userId: user.id,
    email: user.email,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  });

  return { token, expiresAt };
}

export async function validateSession(token: string): Promise<Session | null> {
  try {
    jwt.verify(token, jwtKeys.publicKey, { algorithms: ['RS256'] });
  } catch {
    return null;
  }

  const tokenHash = hashToken(token);
  const cached = await readCachedSession(tokenHash);
  if (cached) {
    return new Date(cached.expiresAt) > new Date() ? cached : null;
  }

  // Sin entrada en Redis (reinicio o caída): se comprueba en PostgreSQL.
  const stored = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: { select: { email: true } } },
  });
  if (!stored || stored.expiresAt <= new Date()) {
    return null;
  }

  const session: Session = {
    userId: stored.userId,
    email: stored.user.email,
    createdAt: stored.createdAt.toISOString(),
    expiresAt: stored.expiresAt.toISOString(),
  };
  await cacheSession(tokenHash, session);
  return session;
}

export async function terminateSession(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  await prisma.session.deleteMany({ where: { tokenHash } });
  try {
    await redis.del(redisKey(tokenHash));
  } catch (error) {
    logger.warn('No se pudo borrar la sesión de Redis', { error: String(error) });
  }
}

export async function cleanupExpiredSessions(): Promise<number> {
  const { count } = await prisma.session.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  return count;
}
