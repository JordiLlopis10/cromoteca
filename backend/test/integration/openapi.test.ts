import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import YAML from 'yaml';
import { prisma } from '../../src/lib/prisma';
import { testApp } from '../helpers';

const app = testApp();
const ANY_UUID = '00000000-0000-4000-8000-000000000000';

type Method = 'get' | 'post' | 'put' | 'delete';

interface OpenApiSpec {
  paths: Record<string, Partial<Record<Method | 'parameters', unknown>>>;
}

const spec = YAML.parse(
  fs.readFileSync(path.resolve(__dirname, '../../openapi.yaml'), 'utf8'),
) as OpenApiSpec;

const operations = Object.entries(spec.paths).flatMap(([route, item]) =>
  (Object.keys(item) as Array<Method | 'parameters'>)
    .filter((key): key is Method => key !== 'parameters')
    .map((method) => [method, route] as const),
);

afterAll(async () => {
  await prisma.$disconnect();
});

describe('especificación OpenAPI', () => {
  it('documenta todos los endpoints', () => {
    expect(operations).toHaveLength(29);
  });

  it.each(operations)('%s %s existe en la API', async (method, route) => {
    const url = `/api${route.replace(/\{pageNumber\}/, '1').replace(/\{\w+\}/g, ANY_UUID)}`;

    const response = await request(app)[method](url);

    const isUnknownRoute =
      response.status === 404 && String(response.body.error?.message).startsWith('Ruta no');
    expect(isUnknownRoute).toBe(false);
  });

  it('sirve la documentación interactiva', async () => {
    const response = await request(app).get('/api/docs/').expect(200);
    expect(response.text).toContain('swagger-ui');
  });
});
