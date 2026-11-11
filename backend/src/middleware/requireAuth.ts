import type { Request, RequestHandler } from 'express';
import { AuthenticationError } from '../lib/errors';
import { validateSession } from '../services/session.service';
import { asyncHandler } from './asyncHandler';

function extractBearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw new AuthenticationError('Autenticación requerida');
  }

  const session = await validateSession(token);
  if (!session) {
    throw new AuthenticationError('Sesión expirada o inválida');
  }

  req.auth = { userId: session.userId, email: session.email, token };
  next();
});

/** Identidad de la petición. Solo se usa en rutas protegidas por `requireAuth`. */
export function currentUser(req: Request): NonNullable<Request['auth']> {
  if (!req.auth) {
    throw new AuthenticationError('Autenticación requerida');
  }
  return req.auth;
}
