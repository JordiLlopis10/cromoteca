import { retryOperation, withTimeout } from '../../src/lib/async';
import { CircuitBreaker, CircuitOpenError } from '../../src/lib/circuitBreaker';

describe('retryOperation', () => {
  it('devuelve el resultado sin reintentar si la operación funciona', async () => {
    const operation = jest.fn().mockResolvedValue('ok');

    await expect(retryOperation(operation, { retries: 3, delayMs: 0 })).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('reintenta hasta 3 veces tras el primer fallo (Req 8.4)', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('fallo'));

    await expect(retryOperation(operation, { retries: 3, delayMs: 0 })).rejects.toThrow('fallo');
    expect(operation).toHaveBeenCalledTimes(4);
  });

  it('se recupera si un reintento funciona', async () => {
    const operation = jest
      .fn()
      .mockRejectedValueOnce(new Error('fallo'))
      .mockResolvedValueOnce('ok');

    await expect(retryOperation(operation, { retries: 3, delayMs: 0 })).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('espera el tiempo indicado entre intentos', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('fallo'));
    const startedAt = Date.now();

    await expect(retryOperation(operation, { retries: 2, delayMs: 50 })).rejects.toThrow();

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(95);
  });

  it('no reintenta los errores no transitorios', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('duplicado'));

    await expect(
      retryOperation(operation, { retries: 3, delayMs: 0, shouldRetry: () => false }),
    ).rejects.toThrow('duplicado');
    expect(operation).toHaveBeenCalledTimes(1);
  });
});

describe('withTimeout', () => {
  it('devuelve el resultado si llega a tiempo', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 100, () => new Error('tarde'))).resolves.toBe(
      'ok',
    );
  });

  it('rechaza si se agota el plazo', async () => {
    const never = new Promise(() => undefined);
    await expect(withTimeout(never, 10, () => new Error('tarde'))).rejects.toThrow('tarde');
  });
});

describe('CircuitBreaker', () => {
  const failing = () => Promise.reject(new Error('fallo'));

  async function trip(breaker: CircuitBreaker, times: number) {
    for (let i = 0; i < times; i += 1) {
      await expect(breaker.execute(failing)).rejects.toThrow('fallo');
    }
  }

  it('se abre tras el umbral de fallos y deja de llamar al servicio', async () => {
    const breaker = new CircuitBreaker('test', { threshold: 3 });
    await trip(breaker, 3);

    const operation = jest.fn();
    await expect(breaker.execute(operation)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(operation).not.toHaveBeenCalled();
  });

  it('prueba de nuevo pasado el tiempo de espera y se cierra si funciona', async () => {
    let now = 0;
    const breaker = new CircuitBreaker('test', {
      threshold: 1,
      resetAfterMs: 1000,
      now: () => now,
    });
    await trip(breaker, 1);

    now = 1001;
    await expect(breaker.execute(() => Promise.resolve('ok'))).resolves.toBe('ok');
    expect(breaker.state).toBe('closed');
  });

  it('vuelve a abrirse si la prueba falla', async () => {
    let now = 0;
    const breaker = new CircuitBreaker('test', {
      threshold: 2,
      resetAfterMs: 1000,
      now: () => now,
    });
    await trip(breaker, 2);

    now = 1001;
    await trip(breaker, 1);
    expect(breaker.state).toBe('open');
  });

  it('un éxito reinicia el contador de fallos', async () => {
    const breaker = new CircuitBreaker('test', { threshold: 2 });
    await trip(breaker, 1);
    await breaker.execute(() => Promise.resolve('ok'));
    await trip(breaker, 1);
    expect(breaker.state).toBe('closed');
  });
});
