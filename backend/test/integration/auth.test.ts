import jwt from 'jsonwebtoken';
import request from 'supertest';
import { jwtKeys } from '../../src/lib/jwtKeys';
import { prisma } from '../../src/lib/prisma';
import { redis } from '../../src/lib/redis';
import {
  consumeOAuthState,
  createOAuthState,
  hashPassword,
  loginWithGoogle,
  verifyPassword,
} from '../../src/services/auth.service';
import {
  cleanupExpiredSessions,
  createSession,
  hashToken,
  validateSession,
} from '../../src/services/session.service';
import { bearer, createUser, PASSWORD, testApp, unique } from '../helpers';

const app = testApp();

const session = (token: string) =>
  request(app).get('/api/auth/session').set('Authorization', `Bearer ${token}`);

describe('POST /api/auth/register', () => {
  it('crea la cuenta y devuelve un token de sesión', async () => {
    const email = `${unique('new')}@example.com`;
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email, password: PASSWORD });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user.email).toBe(email);
    await session(response.body.token).expect(200);
  });

  it('guarda la contraseña hasheada con bcrypt de coste 12', async () => {
    const user = await createUser();
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it.each([
    ['muy corta', '1234567'],
    ['muy larga', 'a'.repeat(129)],
  ])('rechaza una contraseña %s', async (_label, password) => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: `${unique('weak')}@example.com`, password });

    expect(response.status).toBe(400);
    expect(response.body.error.category).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.password).toBeDefined();
  });

  it('acepta contraseñas en los límites de 8 y 128 caracteres', async () => {
    for (const password of ['a'.repeat(8), 'a'.repeat(128)]) {
      await request(app)
        .post('/api/auth/register')
        .send({ email: `${unique('edge')}@example.com`, password })
        .expect(201);
    }
  });

  it('rechaza un email con formato inválido', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'no-es-un-email', password: PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.error.details.email).toBeDefined();
  });

  it('rechaza un email ya registrado, sin distinguir mayúsculas', async () => {
    const user = await createUser();
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: user.email.toUpperCase(), password: PASSWORD });

    expect(response.status).toBe(409);
    expect(response.body.error.category).toBe('DUPLICATE_ERROR');
  });
});

describe('POST /api/auth/login', () => {
  it('devuelve un token con credenciales válidas', async () => {
    const user = await createUser();
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });

    expect(response.status).toBe(200);
    await session(response.body.token).expect(200);
  });

  it('firma el token con RS256', async () => {
    const user = await createUser();
    const decoded = jwt.decode(user.token, { complete: true });
    expect(decoded?.header.alg).toBe('RS256');
    expect(decoded?.payload.sub).toBe(user.id);
  });

  it('rechaza una contraseña incorrecta indicando el motivo', async () => {
    const user = await createUser();
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'incorrecta123' });

    expect(response.status).toBe(401);
    expect(response.body.error.category).toBe('AUTHENTICATION_ERROR');
    expect(response.body.error.message).toBe('Email o contraseña incorrectos');
  });

  it('responde igual si el email no existe, para no revelar qué cuentas hay', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: `${unique('ghost')}@example.com`, password: PASSWORD });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Email o contraseña incorrectos');
  });

  it('bloquea la cuenta 15 minutos tras 5 intentos fallidos', async () => {
    const user = await createUser();
    const attempt = (password: string) =>
      request(app).post('/api/auth/login').send({ email: user.email, password });

    for (let i = 0; i < 5; i += 1) {
      await attempt('incorrecta123').expect(401);
    }

    const blocked = await attempt('incorrecta123');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.category).toBe('RATE_LIMIT_ERROR');

    // Tampoco entra con la contraseña correcta mientras dura el bloqueo.
    await attempt(PASSWORD).expect(429);

    const ttl = await redis.ttl(`ratelimit:login:${user.email}`);
    expect(ttl).toBeGreaterThan(14 * 60);
    expect(ttl).toBeLessThanOrEqual(15 * 60);
  });

  it('un login correcto reinicia el contador de intentos fallidos', async () => {
    const user = await createUser();
    const attempt = (password: string) =>
      request(app).post('/api/auth/login').send({ email: user.email, password });

    for (let i = 0; i < 4; i += 1) {
      await attempt('incorrecta123').expect(401);
    }
    await attempt(PASSWORD).expect(200);
    await attempt('incorrecta123').expect(401);
    await attempt(PASSWORD).expect(200);
  });

  it('sin Redis sigue aplicando el bloqueo con la tabla de intentos', async () => {
    const user = await createUser();
    await prisma.failedLoginAttempt.createMany({
      data: Array.from({ length: 5 }, () => ({ email: user.email })),
    });
    const redisGet = jest.spyOn(redis, 'get').mockRejectedValue(new Error('Redis caído'));

    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD })
      .expect(429);

    redisGet.mockRestore();
  });

  it('una cuenta solo-Google no puede entrar con contraseña', async () => {
    const email = `${unique('google')}@example.com`;
    await loginWithGoogle({ googleId: unique('gid'), email, emailVerified: true });

    await request(app).post('/api/auth/login').send({ email, password: PASSWORD }).expect(401);
  });
});

describe('contraseñas', () => {
  it('distingue contraseñas que solo difieren después del byte 72', async () => {
    const base = 'a'.repeat(80);
    const hash = await hashPassword(`${base}1`);
    await expect(verifyPassword(`${base}1`, hash)).resolves.toBe(true);
    await expect(verifyPassword(`${base}2`, hash)).resolves.toBe(false);
  });
});

describe('sesiones', () => {
  it('rechaza peticiones sin token', async () => {
    const response = await request(app).get('/api/auth/session');
    expect(response.status).toBe(401);
    expect(response.body.error.category).toBe('AUTHENTICATION_ERROR');
  });

  it('rechaza un token manipulado', async () => {
    const user = await createUser();
    await session(`${user.token.slice(0, -4)}AAAA`).expect(401);
  });

  it('rechaza un token firmado con HS256 usando la clave pública como secreto', async () => {
    const user = await createUser();
    const forged = Buffer.from(jwtKeys.publicKey).toString('base64');
    const token = jwt.sign({ email: user.email }, forged, { subject: user.id, expiresIn: 3600 });
    await session(token).expect(401);
  });

  it('crea sesiones que expiran exactamente a las 24 horas', async () => {
    const user = await createUser();
    const row = await prisma.session.findUniqueOrThrow({
      where: { tokenHash: hashToken(user.token) },
    });
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('no guarda el token en claro en la base de datos', async () => {
    const user = await createUser();
    const rows = await prisma.session.findMany({ where: { userId: user.id } });
    expect(rows.map((row) => row.tokenHash)).not.toContain(user.token);
  });

  it('el uso no renueva la sesión: la ventana es fija', async () => {
    const user = await createUser();
    const before = await prisma.session.findUniqueOrThrow({
      where: { tokenHash: hashToken(user.token) },
    });
    await session(user.token).expect(200);
    const after = await prisma.session.findUniqueOrThrow({
      where: { tokenHash: hashToken(user.token) },
    });
    expect(after.expiresAt).toEqual(before.expiresAt);
  });

  it('rechaza una sesión cuya ventana de 24 horas ha terminado', async () => {
    const user = await createUser();

    // Equivale al paso de 24 horas: la sesión deja de estar vigente en BD y en Redis.
    await prisma.session.updateMany({
      where: { tokenHash: hashToken(user.token) },
      data: {
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() - 60 * 60 * 1000),
      },
    });
    await redis.del(`session:${hashToken(user.token)}`);

    await expect(validateSession(user.token)).resolves.toBeNull();
    await session(user.token).expect(401);
  });

  it('rechaza una sesión caducada aunque Redis aún la conserve', async () => {
    const user = await createUser();
    await redis.set(
      `session:${hashToken(user.token)}`,
      JSON.stringify({
        userId: user.id,
        email: user.email,
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      }),
    );

    await session(user.token).expect(401);
  });

  it('rechaza un JWT ya caducado aunque su firma sea correcta', async () => {
    const user = await createUser();
    const expired = jwt.sign({ email: user.email }, jwtKeys.privateKey, {
      algorithm: 'RS256',
      subject: user.id,
      expiresIn: -1,
    });

    await session(expired).expect(401);
  });

  it('sigue validando la sesión desde PostgreSQL si Redis la ha perdido', async () => {
    const user = await createUser();
    await redis.del(`session:${hashToken(user.token)}`);

    await session(user.token).expect(200);
    await expect(redis.get(`session:${hashToken(user.token)}`)).resolves.not.toBeNull();
  });

  it('sigue validando la sesión si Redis no responde', async () => {
    const user = await createUser();
    const redisGet = jest.spyOn(redis, 'get').mockRejectedValue(new Error('Redis caído'));

    await session(user.token).expect(200);

    redisGet.mockRestore();
  });

  it('cleanupExpiredSessions borra solo las sesiones caducadas', async () => {
    const user = await createUser();
    const { token } = await createSession({ id: user.id, email: user.email });
    await prisma.session.updateMany({
      where: { tokenHash: hashToken(token) },
      data: {
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() - 60 * 60 * 1000),
      },
    });

    await expect(cleanupExpiredSessions()).resolves.toBeGreaterThanOrEqual(1);

    await expect(prisma.session.count({ where: { tokenHash: hashToken(token) } })).resolves.toBe(0);
    await expect(
      prisma.session.count({ where: { tokenHash: hashToken(user.token) } }),
    ).resolves.toBe(1);
  });
});

describe('POST /api/auth/logout', () => {
  it('termina la sesión y el token deja de ser válido', async () => {
    const user = await createUser();
    await session(user.token).expect(200);

    await request(app).post('/api/auth/logout').set(bearer(user)).expect(200);

    await session(user.token).expect(401);
  });

  it('no afecta a otras sesiones del mismo usuario', async () => {
    const user = await createUser();
    const second = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });

    await request(app).post('/api/auth/logout').set(bearer(user)).expect(200);

    await session(second.body.token).expect(200);
  });
});

describe('Google OAuth', () => {
  it('sin credenciales configuradas redirige al login con un error', async () => {
    const response = await request(app).get('/api/auth/google');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('http://frontend.test/login?error=oauth_not_configured');
  });

  it('si el usuario niega el permiso vuelve al login con el error', async () => {
    const response = await request(app).get('/api/auth/google/callback?error=access_denied');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('http://frontend.test/login?error=oauth_denied');
  });

  it('un callback con state desconocido o caducado se trata como tiempo agotado', async () => {
    const response = await request(app)
      .get('/api/auth/google/callback?state=caducado&code=abc')
      .set('Cookie', 'oauth_state=caducado');

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('http://frontend.test/login?error=oauth_timeout');
  });

  it('el state caduca a los 300 segundos y solo se puede usar una vez', async () => {
    const state = await createOAuthState();

    const ttl = await redis.ttl(`oauth:state:${state}`);
    expect(ttl).toBeGreaterThan(290);
    expect(ttl).toBeLessThanOrEqual(300);

    await expect(consumeOAuthState(state)).resolves.toBe(true);
    await expect(consumeOAuthState(state)).resolves.toBe(false);
  });

  it('crea la cuenta la primera vez y la recupera las siguientes', async () => {
    const profile = {
      googleId: unique('gid'),
      email: `${unique('google')}@example.com`,
      emailVerified: true,
    };

    const first = await loginWithGoogle(profile);
    const second = await loginWithGoogle(profile);

    expect(second.user.id).toBe(first.user.id);
    await session(first.token).expect(200);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: first.user.id } });
    expect(row.authProvider).toBe('google');
    expect(row.passwordHash).toBeNull();
  });

  it('vincula Google a una cuenta local con el mismo email verificado', async () => {
    const user = await createUser();

    const result = await loginWithGoogle({
      googleId: unique('gid'),
      email: user.email,
      emailVerified: true,
    });

    expect(result.user.id).toBe(user.id);
  });

  it('no vincula una cuenta local si Google no ha verificado el email', async () => {
    const user = await createUser();

    await expect(
      loginWithGoogle({ googleId: unique('gid'), email: user.email, emailVerified: false }),
    ).rejects.toThrow('Google no ha verificado este email');
  });
});

describe('integridad de la tabla users', () => {
  it('la base de datos rechaza una cuenta local sin contraseña', async () => {
    await expect(
      prisma.user.create({
        data: { email: `${unique('check')}@example.com`, authProvider: 'local' },
      }),
    ).rejects.toThrow();
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
