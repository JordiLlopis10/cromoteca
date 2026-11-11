import { CircuitBreaker } from '../../lib/circuitBreaker';
import { tryAcquire, type RateLimit } from '../../lib/rateLimiter';
import type { PriceData, PriceProvider, PriceSource } from './types';

/** Una fuente que no responde en 3 s se descarta (Req 4.3). */
export const PROVIDER_TIMEOUT_MS = 3_000;

/** Aplica a un proveedor el plazo de respuesta, su cupo de peticiones y el cortocircuito. */
export class GuardedProvider {
  private readonly breaker: CircuitBreaker;

  constructor(
    private readonly provider: PriceProvider,
    private readonly rateLimit: RateLimit | null,
    private readonly timeoutMs: number = PROVIDER_TIMEOUT_MS,
  ) {
    this.breaker = new CircuitBreaker(provider.name);
  }

  get name(): PriceSource {
    return this.provider.name;
  }

  async fetchPrices(term: string): Promise<PriceData[]> {
    if (this.rateLimit && !(await tryAcquire(this.rateLimit))) {
      throw new Error(`Cupo de peticiones agotado para ${this.provider.name}`);
    }

    return this.breaker.execute(async () => {
      const controller = new AbortController();
      const timeout = new Promise<never>((_, reject) => {
        const timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`${this.provider.name} no ha respondido en ${this.timeoutMs} ms`));
        }, this.timeoutMs);
        controller.signal.addEventListener('abort', () => clearTimeout(timer));
      });

      try {
        return await Promise.race([this.provider.search(term, controller.signal), timeout]);
      } finally {
        controller.abort();
      }
    });
  }
}
