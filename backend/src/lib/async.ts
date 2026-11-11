export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rechaza con `onTimeout()` si la promesa no se resuelve en `ms` milisegundos. */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  onTimeout: () => Error,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export interface RetryOptions {
  /** Reintentos tras el primer intento fallido. */
  retries: number;
  delayMs: number;
  /** Los errores no reintentables (duplicados, validación) se propagan de inmediato. */
  shouldRetry?: (error: unknown) => boolean;
}

/** Reintenta con espera fija entre intentos (Req 8.4: 3 reintentos, 2 s entre cada uno). */
export async function retryOperation<T>(
  operation: () => Promise<T>,
  { retries, delayMs, shouldRetry = () => true }: RetryOptions,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error)) {
        throw error;
      }
      await sleep(delayMs);
    }
  }
}
