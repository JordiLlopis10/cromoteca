import { randomBytes } from 'node:crypto';
import type { Express } from 'express';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/app';

let cachedApp: Express | undefined;

export function testApp(): Express {
  cachedApp ??= createApp();
  return cachedApp;
}

export const unique = (prefix: string) => `${prefix}-${randomBytes(4).toString('hex')}`;

export const PASSWORD = 'Test1234!';

export interface TestUser {
  id: string;
  email: string;
  token: string;
}

export async function createUser(): Promise<TestUser> {
  const email = `${unique('user')}@example.com`;
  const response = await request(testApp())
    .post('/api/auth/register')
    .send({ email, password: PASSWORD })
    .expect(201);
  return { id: response.body.user.id, email, token: response.body.token };
}

export const bearer = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

export function cardPayload(overrides: Record<string, unknown> = {}) {
  return {
    playerName: 'Cristiano Ronaldo',
    team: 'Al Nassr',
    season: 2024,
    collectionName: unique('Panini Saudi League'),
    acquisitionSource: 'purchased',
    purchasePrice: 15,
    currency: 'EUR',
    ...overrides,
  };
}

export async function createCard(user: TestUser, overrides: Record<string, unknown> = {}) {
  const response = await request(testApp())
    .post('/api/cards')
    .set(bearer(user))
    .send(cardPayload(overrides))
    .expect(201);
  return response.body.card as Record<string, unknown> & { id: string; collectionId: string };
}

export async function createCollection(user: TestUser, total = 30, season = 2024) {
  const response = await request(testApp())
    .post('/api/collections')
    .set(bearer(user))
    .send({
      name: unique('Panini Liga'),
      season,
      publisher: 'Panini',
      totalSequenceNumbers: total,
    })
    .expect(201);
  return response.body.collection as { id: string; name: string; season: number };
}

export function makeImage(
  width: number,
  height: number,
  format: 'jpeg' | 'png' | 'webp' = 'jpeg',
): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 40, b: 60 } },
  })
    .toFormat(format)
    .toBuffer();
}
