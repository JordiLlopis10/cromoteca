import { Router, type Request, type Response } from 'express';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { z } from 'zod';
import { env, isProduction } from '../config/env';
import { logger } from '../lib/logger';
import { parseInput } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser, requireAuth } from '../middleware/requireAuth';
import {
  consumeOAuthState,
  createOAuthState,
  loginUser,
  loginWithGoogle,
  OAUTH_STATE_TTL_SECONDS,
  registerUser,
  type AuthResult,
  type GoogleProfile,
} from '../services/auth.service';
import { terminateSession } from '../services/session.service';

const OAUTH_STATE_COOKIE = 'oauth_state';

const emailField = z.email('El email no es válido').max(255, 'El email es demasiado largo');
const passwordField = z
  .string('La contraseña es obligatoria')
  .min(8, 'La contraseña debe tener entre 8 y 128 caracteres')
  .max(128, 'La contraseña debe tener entre 8 y 128 caracteres');

const credentialsSchema = z.object({ email: emailField, password: passwordField });

function authResponse({ token, expiresAt, user }: AuthResult) {
  return { success: true, token, expiresAt: expiresAt.toISOString(), user };
}

function redirectToLogin(res: Response, error: string) {
  res.redirect(`${env.FRONTEND_URL}/login?error=${error}`);
}

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

if (googleEnabled) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID as string,
        clientSecret: env.GOOGLE_CLIENT_SECRET as string,
        callbackURL: env.GOOGLE_CALLBACK_URL ?? `${env.PUBLIC_API_URL}/api/auth/google/callback`,
      },
      (_accessToken, _refreshToken, profile, done) => {
        const email = profile.emails?.[0]?.value;
        if (!email) {
          done(new Error('Google no ha facilitado un email'));
          return;
        }
        const googleProfile: GoogleProfile = {
          googleId: profile.id,
          email,
          emailVerified: String(profile.emails?.[0]?.verified) !== 'false',
        };
        done(null, googleProfile);
      },
    ),
  );
}

export const authRouter = Router();

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password } = parseInput(credentialsSchema, req.body);
    const result = await registerUser(email, password);
    res.status(201).json(authResponse(result));
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = parseInput(credentialsSchema, req.body);
    const result = await loginUser(email, password, req.ip);
    res.json(authResponse(result));
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    await terminateSession(currentUser(req).token);
    res.json({ success: true });
  }),
);

authRouter.get('/session', requireAuth, (req, res) => {
  const { userId, email } = currentUser(req);
  res.json({ user: { id: userId, email } });
});

authRouter.get(
  '/google',
  asyncHandler(async (req, res, next) => {
    if (!googleEnabled) {
      redirectToLogin(res, 'oauth_not_configured');
      return;
    }

    let state: string;
    try {
      state = await createOAuthState();
    } catch (error) {
      logger.warn('No se pudo iniciar Google OAuth', { error: String(error) });
      redirectToLogin(res, 'oauth_failed');
      return;
    }

    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: OAUTH_STATE_TTL_SECONDS * 1000,
    });
    passport.authenticate('google', { scope: ['profile', 'email'], session: false, state })(
      req,
      res,
      next,
    );
  }),
);

function completeGoogleLogin(req: Request, res: Response) {
  passport.authenticate(
    'google',
    { session: false },
    (error: unknown, profile: GoogleProfile | false) => {
      if (error || !profile) {
        logger.warn('Fallo en Google OAuth', { error: String(error) });
        redirectToLogin(res, 'oauth_failed');
        return;
      }
      loginWithGoogle(profile)
        .then(({ token }) => {
          // En el fragmento: a diferencia de la query, no llega a servidores ni a registros.
          res.redirect(`${env.FRONTEND_URL}/auth/callback#token=${encodeURIComponent(token)}`);
        })
        .catch((loginError: unknown) => {
          logger.warn('Fallo en Google OAuth', { error: String(loginError) });
          redirectToLogin(res, 'oauth_failed');
        });
    },
  )(req, res);
}

authRouter.get(
  '/google/callback',
  asyncHandler(async (req, res) => {
    const cookies = req.cookies as Record<string, string | undefined>;
    const cookieState = cookies[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE);

    if (typeof req.query.error === 'string') {
      redirectToLogin(res, 'oauth_denied');
      return;
    }

    const { state } = req.query;
    const stateIsValid =
      typeof state === 'string' && state === cookieState && (await consumeOAuthState(state));
    if (!stateIsValid) {
      redirectToLogin(res, 'oauth_timeout');
      return;
    }

    completeGoogleLogin(req, res);
  }),
);
