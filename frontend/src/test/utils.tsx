import { ThemeProvider } from '@mui/material';
import { render } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { client } from '@/api/client';
import { setupStore, type RootState } from '@/app/store';
import { theme } from '@/theme';
import type { Card, CollectionSummary } from '@/types';

export interface MockResponse {
  status?: number;
  data?: unknown;
  headers?: Record<string, string>;
}

type Handler = (config: InternalAxiosRequestConfig) => MockResponse;
export type MockRoutes = Record<string, Handler | MockResponse>;

/** Sustituye la red: las rutas se indican como 'GET /cards'. */
export function mockApi(routes: MockRoutes) {
  const calls: Array<{ key: string; config: InternalAxiosRequestConfig }> = [];

  client.defaults.adapter = async (config) => {
    const key = `${config.method?.toUpperCase()} ${config.url}`;
    calls.push({ key, config });

    const route = routes[key];
    if (!route) {
      throw new AxiosError(`Ruta sin simular: ${key}`, 'ERR_NETWORK', config);
    }
    const {
      status = 200,
      data,
      headers = {},
    } = typeof route === 'function' ? route(config) : route;
    const response: AxiosResponse = { data, status, statusText: '', headers, config };
    if (status >= 400) {
      throw new AxiosError('Error', 'ERR_BAD_RESPONSE', config, undefined, response);
    }
    return response;
  };

  return {
    calls,
    callsTo: (key: string) => calls.filter((call) => call.key === key),
    bodyOf: (key: string) => {
      const data = calls.findLast((call) => call.key === key)?.config.data as string | undefined;
      return data === undefined ? undefined : (JSON.parse(data) as Record<string, unknown>);
    },
  };
}

export const apiError = (status: number, message: string, details?: Record<string, string>) => ({
  status,
  data: { error: { category: 'ERROR', message, statusCode: status, details } },
});

interface RenderOptions {
  route?: string;
  preloadedState?: Partial<RootState>;
}

export const loggedIn: Partial<RootState> = {
  auth: { token: 'token', user: { id: 'user-1', email: 'ana@example.com' } },
};

export function renderApp(
  ui: ReactElement,
  { route = '/', preloadedState = loggedIn }: RenderOptions = {},
) {
  const store = setupStore(preloadedState);
  const result = render(
    <ThemeProvider theme={theme}>
      <Provider store={store}>
        <MemoryRouter
          initialEntries={[route]}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          {ui}
        </MemoryRouter>
      </Provider>
    </ThemeProvider>,
  );
  return { store, ...result };
}

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    userId: 'user-1',
    playerName: 'Lionel Messi',
    team: 'Inter Miami',
    season: 2024,
    collectionName: 'Topps Chrome',
    collectionId: 'collection-1',
    acquisitionSource: 'purchased',
    purchasePrice: 25.5,
    packCost: null,
    currency: 'EUR',
    imageUrl: 'https://cdn.test/original.jpg',
    thumbnailUrl: 'https://cdn.test/thumb.webp',
    optimizedUrl: 'https://cdn.test/optimized.webp',
    previewUrl: 'https://cdn.test/preview.webp',
    sequenceNumber: 7,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeCollection(overrides: Partial<CollectionSummary> = {}): CollectionSummary {
  return {
    id: 'collection-1',
    name: 'Topps Chrome',
    publisher: 'Topps',
    season: 2024,
    totalCards: 27,
    ownedCards: 9,
    completionPercentage: 33.3,
    coverUrl: null,
    coverThumbnailUrl: null,
    featuredPlayers: [],
    ...overrides,
  };
}
