import * as matchers from '@testing-library/jest-dom/matchers';
import type {} from '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// `@testing-library/jest-dom/vitest` se carga fuera del ejecutor de módulos de Vitest y,
// con Vitest 5, registra los matchers en otra instancia de `expect`: los tests no los
// ven. Se registran aquí, en la que usan los tests. De ese módulo solo se toman los tipos.
expect.extend(matchers);

configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom no implementa estas API del navegador. Por defecto se simula un escritorio.
window.matchMedia = ((query: string) => ({
  matches: query.includes('min-width') && !query.includes('max-width'),
  media: query,
  onchange: null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  addListener: () => undefined,
  removeListener: () => undefined,
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

URL.createObjectURL ??= () => 'blob:preview';
URL.revokeObjectURL ??= () => undefined;
