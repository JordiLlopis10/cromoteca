export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`Circuito abierto para ${name}`);
    this.name = 'CircuitOpenError';
  }
}

type State = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerOptions {
  threshold?: number;
  resetAfterMs?: number;
  now?: () => number;
}

/** Deja de llamar a un servicio externo tras varios fallos seguidos. */
export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private currentState: State = 'closed';
  private readonly threshold: number;
  private readonly resetAfterMs: number;
  private readonly now: () => number;

  constructor(
    private readonly name: string,
    { threshold = 5, resetAfterMs = 60_000, now = Date.now }: CircuitBreakerOptions = {},
  ) {
    this.threshold = threshold;
    this.resetAfterMs = resetAfterMs;
    this.now = now;
  }

  get state(): State {
    return this.currentState;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.currentState === 'open') {
      if (this.now() - this.openedAt < this.resetAfterMs) {
        throw new CircuitOpenError(this.name);
      }
      this.currentState = 'half-open';
    }

    try {
      const result = await operation();
      this.failures = 0;
      this.currentState = 'closed';
      return result;
    } catch (error) {
      this.failures += 1;
      if (this.currentState === 'half-open' || this.failures >= this.threshold) {
        this.currentState = 'open';
        this.openedAt = this.now();
      }
      throw error;
    }
  }
}
