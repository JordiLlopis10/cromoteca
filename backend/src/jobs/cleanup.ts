import { logger } from '../lib/logger';
import { cleanupFailedLoginAttempts } from '../services/auth.service';
import { prunePriceHistory } from '../services/price/price.service';
import { cleanupExpiredSessions } from '../services/session.service';

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

export async function runCleanup(): Promise<void> {
  const [sessions, attempts, prices] = await Promise.all([
    cleanupExpiredSessions(),
    cleanupFailedLoginAttempts(),
    prunePriceHistory(),
  ]);
  logger.info('Limpieza periódica completada', { sessions, attempts, prices });
}

export function scheduleCleanup(): NodeJS.Timeout {
  const run = () => {
    runCleanup().catch((error: unknown) => {
      logger.error('Falló la limpieza periódica', { error: String(error) });
    });
  };
  run();
  const timer = setInterval(run, CLEANUP_INTERVAL_MS);
  timer.unref();
  return timer;
}
