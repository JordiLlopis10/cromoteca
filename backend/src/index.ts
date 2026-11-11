import { createApp } from './app';
import { env } from './config/env';
import { scheduleCleanup } from './jobs/cleanup';
import { retryOperation } from './lib/async';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';
import { storage } from './storage';

/** El almacenamiento puede tardar en arrancar y la API funciona sin él, salvo las imágenes. */
async function prepareStorage(): Promise<void> {
  try {
    await retryOperation(async () => storage.prepare?.(), { retries: 5, delayMs: 2_000 });
  } catch (error) {
    logger.error('El almacenamiento de imágenes no está disponible', { error: String(error) });
  }
}

async function main(): Promise<void> {
  await prisma.$connect();
  await prepareStorage();

  if (!env.PRICE_PROVIDER_MOCK) {
    // Los precios simulados de desarrollo no deben contaminar las medias reales.
    await prisma.priceHistory.deleteMany({ where: { source: 'mock' } });
  }

  const cleanupTimer = scheduleCleanup();

  const server = createApp().listen(env.PORT, () => {
    logger.info(`API escuchando en el puerto ${env.PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} recibido: cerrando`);
    clearInterval(cleanupTimer);
    server.close(() => {
      void Promise.allSettled([prisma.$disconnect(), redis.quit()]).then(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error: unknown) => {
  logger.error('No se pudo arrancar la API', { error: String(error) });
  process.exit(1);
});
