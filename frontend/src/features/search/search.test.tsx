import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, makeCard, makeCollection, mockApi, renderApp } from '@/test/utils';
import type { SearchResponse } from '@/types';
import SearchPage from './SearchPage';

const searchResponse = (overrides: Partial<SearchResponse> = {}): SearchResponse => ({
  cards: [makeCard()],
  totalCount: 1,
  hasMore: false,
  executionTime: 12,
  message: null,
  ...overrides,
});

const baseRoutes = {
  'GET /collections': { data: { collections: [makeCollection()] } },
  'POST /search/cards': { data: searchResponse() },
};

describe('SearchPage', () => {
  it('muestra todos los filtros', async () => {
    mockApi(baseRoutes);
    renderApp(<SearchPage />);

    expect(screen.getByLabelText('Jugador')).toBeInTheDocument();
    expect(screen.getByLabelText('Equipo')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Temporada' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Colección' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Fuente de adquisición' })).toBeInTheDocument();
    await screen.findByText(/1 cromo/);
  });

  it('muestra los datos de cada resultado (Req 3.11)', async () => {
    mockApi(baseRoutes);
    renderApp(<SearchPage />);

    expect(await screen.findByAltText('Cromo de Lionel Messi')).toBeInTheDocument();
    expect(screen.getByText('Lionel Messi')).toBeInTheDocument();
    expect(screen.getByText('2024')).toBeInTheDocument();
    expect(screen.getByText('Topps Chrome')).toBeInTheDocument();
    expect(screen.getByText('Comprado')).toBeInTheDocument();
  });

  it('informa del total y del tiempo de ejecución', async () => {
    mockApi(baseRoutes);
    renderApp(<SearchPage />);

    expect(await screen.findByText(/1 cromo · 12 ms/)).toBeInTheDocument();
  });

  it('avisa si hay más de 100 coincidencias (Req 3.5)', async () => {
    mockApi({
      ...baseRoutes,
      'POST /search/cards': {
        data: searchResponse({
          cards: Array.from({ length: 100 }, (_, index) => makeCard({ id: `c${index}` })),
          totalCount: 240,
          hasMore: true,
        }),
      },
    });
    renderApp(<SearchPage />);

    expect(await screen.findByText(/primeros 100 de 240 cromos/)).toBeInTheDocument();
  });

  it('exige 2 caracteres y no consulta con menos (Req 3.8, 3.9)', async () => {
    const api = mockApi(baseRoutes);
    const user = userEvent.setup();
    renderApp(<SearchPage />);
    await screen.findByText(/1 cromo/);
    const before = api.callsTo('POST /search/cards').length;

    await user.type(screen.getByLabelText('Jugador'), 'm');

    expect(await screen.findByText('Introduce al menos 2 caracteres')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(api.callsTo('POST /search/cards')).toHaveLength(before);
  });

  it('aplica el filtro tras una pausa al escribir', async () => {
    const api = mockApi(baseRoutes);
    const user = userEvent.setup();
    renderApp(<SearchPage />);
    await screen.findByText(/1 cromo/);

    await user.type(screen.getByLabelText('Jugador'), 'messi');

    await waitFor(() => {
      expect(api.bodyOf('POST /search/cards')).toEqual({ playerName: 'messi' });
    });
    const typed = api
      .callsTo('POST /search/cards')
      .filter(({ config }) => String(config.data).includes('playerName'));
    expect(typed.length).toBeLessThanOrEqual(2);
  });

  it('combina varios filtros', async () => {
    const api = mockApi(baseRoutes);
    const user = userEvent.setup();
    renderApp(<SearchPage />);
    await screen.findByText(/1 cromo/);

    await user.type(screen.getByLabelText('Equipo'), 'inter');
    await user.click(screen.getByRole('combobox', { name: 'Temporada' }));
    await user.click(await screen.findByRole('option', { name: '2024' }));

    await waitFor(() => {
      expect(api.bodyOf('POST /search/cards')).toEqual({ team: 'inter', season: 2024 });
    });
  });

  it('muestra el mensaje de cero resultados (Req 3.6)', async () => {
    mockApi({
      ...baseRoutes,
      'POST /search/cards': {
        data: searchResponse({
          cards: [],
          totalCount: 0,
          message: 'Ningún cromo coincide con tus criterios de búsqueda',
        }),
      },
    });
    renderApp(<SearchPage />);

    expect(
      await screen.findByText('Ningún cromo coincide con tus criterios de búsqueda'),
    ).toBeInTheDocument();
  });

  it('si se agota el tiempo informa y permite reintentar (Req 3.12)', async () => {
    let timedOut = true;
    mockApi({
      ...baseRoutes,
      'POST /search/cards': () =>
        timedOut
          ? apiError(504, 'La búsqueda ha superado el tiempo de espera. Inténtalo de nuevo.')
          : { data: searchResponse() },
    });
    const user = userEvent.setup();
    renderApp(<SearchPage />);

    expect(await screen.findByText(/superado el tiempo de espera/)).toBeInTheDocument();

    timedOut = false;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText(/1 cromo/)).toBeInTheDocument();
  });

  it('abre el detalle del cromo al seleccionarlo', async () => {
    mockApi({
      ...baseRoutes,
      'GET /prices/card-1': { data: { prices: null, isStale: false, message: 'Sin datos' } },
      'GET /prices/card-1/history': {
        data: { history: [], summary: {}, notice: 'none', message: 'Sin historial' },
      },
    });
    const user = userEvent.setup();
    renderApp(<SearchPage />);

    await user.click(await screen.findByAltText('Cromo de Lionel Messi'));

    expect(await screen.findByRole('heading', { name: 'Precio de mercado' })).toBeInTheDocument();
  });
});
