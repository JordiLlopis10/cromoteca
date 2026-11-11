import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    // Corta en el propio PostgreSQL las consultas que superen el límite (Req 8.7).
    statement_timeout: env.DB_QUERY_TIMEOUT_MS,
    connectionTimeoutMillis: env.DB_QUERY_TIMEOUT_MS,
  });
  return new PrismaClient({ adapter });
}

export const prisma = createPrismaClient();
