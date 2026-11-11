import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  AuthenticationError,
  DuplicateError,
  RateLimitError,
  ValidationError,
} from '../lib/errors';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';
import { createSession, type SessionToken } from './session.service';

const BCRYPT_COST = 12;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_SECONDS = 15 * 60;
export const OAUTH_STATE_TTL_SECONDS = 300;

export interface UserProfile {
  id: string;
  email: string;
}

export interface AuthResult extends SessionToken {
  user: UserProfile;
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
}

const lockoutKey = (email: string) => `ratelimit:login:${email}`;
const oauthStateKey = (state: string) => `oauth:state:${state}`;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * bcrypt ignora lo que pasa de 72 bytes y la contraseña admite 128 caracteres:
 * se resume antes con SHA-256 para que cuente la contraseña entera.
 */
function preHash(password: string): string {
  return createHash('sha256').update(password).digest('base64');
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(preHash(password), BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(preHash(password), hash);
}

// Hash válido contra el que comparar cuando la cuenta no existe, para que la respuesta
// tarde lo mismo y no revele qué emails están registrados.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(32).toString('hex')));

/** Redis es la vía rápida; si no responde, se cuenta en `failed_login_attempts`. */
async function countFailedAttempts(email: string): Promise<number> {
  try {
    return Number((await redis.get(lockoutKey(email))) ?? 0);
  } catch (error) {
    logger.warn('Redis no disponible para el bloqueo de login', { error: String(error) });
    return prisma.failedLoginAttempt.count({
      where: { email, attemptedAt: { gte: new Date(Date.now() - LOCKOUT_SECONDS * 1000) } },
    });
  }
}

async function assertNotLocked(email: string): Promise<void> {
  if ((await countFailedAttempts(email)) >= MAX_FAILED_ATTEMPTS) {
    throw new RateLimitError(
      'Demasiados intentos fallidos. La cuenta está bloqueada temporalmente durante 15 minutos.',
    );
  }
}

async function registerFailedAttempt(email: string, ipAddress?: string): Promise<void> {
  await prisma.failedLoginAttempt.create({ data: { email, ipAddress } });
  try {
    const attempts = await redis.incr(lockoutKey(email));
    if (attempts === 1 || attempts >= MAX_FAILED_ATTEMPTS) {
      // Al llegar al límite se reinicia el TTL: el bloqueo dura 15 min desde el 5.º fallo.
      await redis.expire(lockoutKey(email), LOCKOUT_SECONDS);
    }
  } catch (error) {
    logger.warn('Redis no disponible para el bloqueo de login', { error: String(error) });
  }
}

async function clearFailedAttempts(email: string): Promise<void> {
  await prisma.failedLoginAttempt.deleteMany({ where: { email } });
  try {
    await redis.del(lockoutKey(email));
  } catch (error) {
    logger.warn('Redis no disponible para el bloqueo de login', { error: String(error) });
  }
}

export async function registerUser(rawEmail: string, password: string): Promise<AuthResult> {
  const email = normalizeEmail(rawEmail);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new DuplicateError('Ya existe una cuenta con ese email');
  }

  const user = await prisma.user.create({
    data: { email, passwordHash: await hashPassword(password), authProvider: 'local' },
  });
  const session = await createSession(user);
  return { ...session, user: { id: user.id, email: user.email } };
}

export async function loginUser(
  rawEmail: string,
  password: string,
  ipAddress?: string,
): Promise<AuthResult> {
  const email = normalizeEmail(rawEmail);
  await assertNotLocked(email);

  const user = await prisma.user.findUnique({ where: { email } });
  const validPassword = await verifyPassword(
    password,
    user?.passwordHash ?? (await getDummyHash()),
  );

  if (!user?.passwordHash || !validPassword) {
    await registerFailedAttempt(email, ipAddress);
    throw new AuthenticationError('Email o contraseña incorrectos');
  }

  await clearFailedAttempts(email);
  const session = await createSession(user);
  return { ...session, user: { id: user.id, email: user.email } };
}

/** Crea o recupera la cuenta asociada a un perfil de Google (Req 1.4). */
export async function loginWithGoogle(profile: GoogleProfile): Promise<AuthResult> {
  const email = normalizeEmail(profile.email);

  let user = await prisma.user.findUnique({ where: { googleId: profile.googleId } });
  if (!user) {
    const byEmail = await prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      if (!profile.emailVerified) {
        throw new ValidationError('Google no ha verificado este email');
      }
      user = await prisma.user.update({
        where: { id: byEmail.id },
        data: { googleId: profile.googleId },
      });
      logger.info('Cuenta local vinculada con Google', { userId: user.id });
    } else {
      user = await prisma.user.create({
        data: { email, googleId: profile.googleId, authProvider: 'google' },
      });
    }
  }

  const session = await createSession(user);
  return { ...session, user: { id: user.id, email: user.email } };
}

/** El `state` de OAuth caduca a los 300 s: así se aplica el tiempo máximo del flujo (Req 1.6). */
export async function createOAuthState(): Promise<string> {
  const state = randomBytes(24).toString('hex');
  await redis.set(oauthStateKey(state), '1', 'EX', OAUTH_STATE_TTL_SECONDS);
  return state;
}

export async function consumeOAuthState(state: string): Promise<boolean> {
  const deleted = await redis.del(oauthStateKey(state));
  return deleted === 1;
}

export async function cleanupFailedLoginAttempts(): Promise<number> {
  const { count } = await prisma.failedLoginAttempt.deleteMany({
    where: { attemptedAt: { lt: new Date(Date.now() - LOCKOUT_SECONDS * 1000) } },
  });
  return count;
}
