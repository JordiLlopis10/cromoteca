import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  apiError,
  makeCard,
  makeCollection,
  mockApi,
  renderApp,
  type MockRoutes,
} from '@/test/utils';
import type { AggregatedPrices, PriceData, PriceHistoryResponse } from '@/types';
import { CardDetailModal } from './CardDetailModal';
import CardManagementPage from './CardManagementPage';
import MarketHistory from './MarketHistory';
import { PriceInformation } from './PriceInformation';

const listRoutes = (cards = [makeCard()], totalPages = 1): MockRoutes => ({
  'GET /collections': { data: { collections: [makeCollection()] } },
  'GET /cards': {
    data: { cards, pagination: { currentPage: 1, totalPages, totalCount: cards.length } },
  },
});

function price(overrides: Partial<PriceData> = {}): PriceData {
  return {
    amount: 12,
    currency: 'EUR',
    source: 'ebay',
    listingType: 'listing',
    timestamp: '2026-05-01T10:00:00.000Z',
    ...overrides,
  };
}

function prices(overrides: Partial<AggregatedPrices> = {}): AggregatedPrices {
  return {
    currency: 'EUR',
    last30Days: { sales: [], listings: [price()], average: 15.5, min: 10, max: 21 },
    sales90Days: [price({ listingType: 'sale', amount: 9.99, source: 'wallapop' })],
    currentListings: [price({ url: 'https://ebay.test/1' })],
    dataAge: 0,
    isSimulated: false,
    ...overrides,
  };
}

const historyResponse = (overrides: Partial<PriceHistoryResponse> = {}): PriceHistoryResponse => ({
  history: [
    { date: '2026-05-01', prices: [price(), price({ amount: 14 })], average: 13, min: 12, max: 14 },
  ],
  summary: { average: 13, min: 12, max: 14, currency: 'EUR', count: 2 },
  notice: null,
  message: null,
  ...overrides,
});

describe('CardManagementPage', () => {
  it('muestra los cromos con su miniatura', async () => {
    mockApi(listRoutes());
    renderApp(<CardManagementPage />);

    const image = await screen.findByAltText('Cromo de Lionel Messi');
    expect(image).toHaveAttribute('src', 'https://cdn.test/thumb.webp');
    expect(screen.getByText('Topps Chrome')).toBeInTheDocument();
    expect(screen.getByText('Comprado')).toBeInTheDocument();
  });

  it('muestra un indicador mientras carga', () => {
    mockApi(listRoutes());
    renderApp(<CardManagementPage />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument();
  });

  it('muestra la paginación si hay más de una página', async () => {
    mockApi(listRoutes([makeCard()], 3));
    renderApp(<CardManagementPage />);

    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
  });

  it('pide la página siguiente', async () => {
    const api = mockApi(listRoutes([makeCard()], 3));
    const user = userEvent.setup();
    renderApp(<CardManagementPage />);

    await user.click(await screen.findByRole('button', { name: 'Go to next page' }));

    await waitFor(() => {
      expect(api.calls.at(-1)?.config.params).toMatchObject({ page: 2, limit: 50 });
    });
  });

  it('permite cambiar a la vista de lista', async () => {
    mockApi(listRoutes());
    const user = userEvent.setup();
    renderApp(<CardManagementPage />);
    await screen.findByAltText('Cromo de Lionel Messi');

    await user.click(screen.getByRole('button', { name: 'Lista' }));

    expect(screen.getByText('25,50 €')).toBeInTheDocument();
  });

  it('invita a añadir el primer cromo si no hay ninguno', async () => {
    mockApi(listRoutes([]));
    renderApp(<CardManagementPage />);

    expect(await screen.findByText('Aún no tienes cromos')).toBeInTheDocument();
  });

  it('si falla la carga muestra el error y permite reintentar (Req 8.8)', async () => {
    let fail = true;
    mockApi({
      ...listRoutes(),
      'GET /cards': () =>
        fail
          ? apiError(500, 'Error al acceder a la base de datos')
          : {
              data: {
                cards: [makeCard()],
                pagination: { currentPage: 1, totalPages: 1, totalCount: 1 },
              },
            },
    });
    const user = userEvent.setup();
    renderApp(<CardManagementPage />);

    expect(await screen.findByText('Error al acceder a la base de datos')).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByAltText('Cromo de Lionel Messi')).toBeInTheDocument();
  });

  it('filtra por jugador sin una petición por cada tecla', async () => {
    const api = mockApi(listRoutes());
    const user = userEvent.setup();
    renderApp(<CardManagementPage />);
    await screen.findByAltText('Cromo de Lionel Messi');
    const before = api.callsTo('GET /cards').length;

    await user.type(screen.getByLabelText('Jugador'), 'messi');

    await waitFor(() => {
      expect(api.calls.at(-1)?.config.params).toMatchObject({ player: 'messi' });
    });
    expect(api.callsTo('GET /cards').length - before).toBeLessThanOrEqual(2);
  });

  it('agrupa por categoría mostrando encabezado y conteo (Req 7)', async () => {
    mockApi({
      ...listRoutes(),
      'GET /cards/grouped': {
        data: {
          by: 'team',
          groups: [
            { key: 'a', label: 'Barcelona', count: 2, cards: [makeCard()] },
            { key: 'b', label: 'Vacío', count: 0, cards: [] },
          ],
        },
      },
    });
    const user = userEvent.setup();
    renderApp(<CardManagementPage />);
    await screen.findByAltText('Cromo de Lionel Messi');

    await user.click(screen.getByRole('combobox', { name: 'Agrupar por' }));
    await user.click(await screen.findByRole('option', { name: 'Equipo' }));

    expect(await screen.findByRole('heading', { name: 'Barcelona' })).toBeInTheDocument();
    expect(screen.getByText('2 cromos')).toBeInTheDocument();
    expect(screen.getByText('0 cromos')).toBeInTheDocument();
  });

  it('abre el formulario con ?new=1', async () => {
    mockApi(listRoutes());
    renderApp(<CardManagementPage />, { route: '/cards?new=1' });

    expect(await screen.findByRole('heading', { name: 'Añadir cromo' })).toBeInTheDocument();
  });
});

describe('CardDetailModal', () => {
  const detailRoutes: MockRoutes = {
    'GET /prices/card-1': { data: { prices: prices(), isStale: false, message: null } },
    'GET /prices/card-1/history': { data: historyResponse() },
  };

  it('muestra la imagen optimizada y los datos del cromo', async () => {
    mockApi(detailRoutes);
    renderApp(<CardDetailModal card={makeCard()} onClose={vi.fn()} onEdit={vi.fn()} />);

    expect(screen.getByAltText('Cromo de Lionel Messi')).toHaveAttribute(
      'src',
      'https://cdn.test/optimized.webp',
    );
    expect(screen.getByText('Inter Miami')).toBeInTheDocument();
    expect(screen.getByText('#7')).toBeInTheDocument();
    expect(screen.getByText('Precio de compra')).toBeInTheDocument();
    expect(screen.getByText('25,50 €')).toBeInTheDocument();
    expect(await screen.findByText('15,50 €')).toBeInTheDocument();
  });

  it('en una apertura de sobre muestra el coste del sobre', async () => {
    mockApi(detailRoutes);
    const card = makeCard({
      acquisitionSource: 'pack_opening',
      purchasePrice: null,
      packCost: 1.2,
    });
    renderApp(<CardDetailModal card={card} onClose={vi.fn()} onEdit={vi.fn()} />);

    expect(screen.getByText('Apertura de sobre')).toBeInTheDocument();
    expect(screen.getByText('Coste del sobre')).toBeInTheDocument();
    expect(screen.getByText('1,20 €')).toBeInTheDocument();
    await screen.findByText('15,50 €');
  });

  it('si no se indicó el coste del sobre no muestra 0,00 €', async () => {
    mockApi(detailRoutes);
    const card = makeCard({ acquisitionSource: 'pack_opening', purchasePrice: null, packCost: 0 });
    renderApp(<CardDetailModal card={card} onClose={vi.fn()} onEdit={vi.fn()} />);

    expect(screen.getByText('No indicado')).toBeInTheDocument();
    expect(screen.queryByText('0,00 €')).not.toBeInTheDocument();
    await screen.findByText('15,50 €');
  });

  it('sin foto del cromo muestra la del jugador, citando autor y licencia', async () => {
    mockApi({
      ...detailRoutes,
      'GET /players/photo': {
        data: {
          photo: {
            playerName: 'Lionel Messi',
            url: 'https://media.test/players/messi.webp',
            source: 'wikipedia',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Messi.jpg',
            author: 'Autora',
            license: 'CC BY-SA 4.0',
            licenseUrl: null,
          },
        },
      },
    });
    const card = makeCard({
      imageUrl: null,
      thumbnailUrl: null,
      optimizedUrl: null,
      previewUrl: null,
    });
    renderApp(<CardDetailModal card={card} onClose={vi.fn()} onEdit={vi.fn()} />);

    expect(await screen.findByAltText('Foto de Lionel Messi')).toBeInTheDocument();
    expect(screen.getByText(/Foto de referencia del jugador, no de tu cromo/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Foto: Autora · CC BY-SA 4.0' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Messi.jpg',
    );
    await screen.findByText('15,50 €');
  });

  it('si no hay foto del jugador muestra su silueta', async () => {
    mockApi({ ...detailRoutes, 'GET /players/photo': { data: { photo: null } } });
    const card = makeCard({ thumbnailUrl: null, optimizedUrl: null, previewUrl: null });
    renderApp(<CardDetailModal card={card} onClose={vi.fn()} onEdit={vi.fn()} />);

    expect(await screen.findByRole('img', { name: 'Lionel Messi, sin foto' })).toBeInTheDocument();
    expect(await screen.findByText(/Este cromo no tiene foto/)).toBeInTheDocument();
    await screen.findByText('15,50 €');
  });

  it('pide el historial cuando ya han llegado los precios', async () => {
    const api = mockApi(detailRoutes);
    renderApp(<CardDetailModal card={makeCard()} onClose={vi.fn()} onEdit={vi.fn()} />);

    await screen.findByRole('button', { name: 'Ver la tabla de precios' });

    const keys = api.calls.map((call) => call.key);
    expect(keys.indexOf('GET /prices/card-1')).toBeLessThan(
      keys.indexOf('GET /prices/card-1/history'),
    );
  });

  it('pide confirmación antes de eliminar', async () => {
    const api = mockApi({ ...detailRoutes, 'DELETE /cards/card-1': { data: { success: true } } });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(<CardDetailModal card={makeCard()} onClose={onClose} onEdit={vi.fn()} />);
    await screen.findByText('15,50 €');

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(api.callsTo('DELETE /cards/card-1')).toHaveLength(0);

    const confirmation = screen.getByRole('dialog', { name: '¿Eliminar este cromo?' });
    await user.click(within(confirmation).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.callsTo('DELETE /cards/card-1')).toHaveLength(1);
  });

  it('el botón Editar pide editar ese cromo', async () => {
    mockApi(detailRoutes);
    const onEdit = vi.fn();
    const card = makeCard();
    const user = userEvent.setup();
    renderApp(<CardDetailModal card={card} onClose={vi.fn()} onEdit={onEdit} />);
    await screen.findByText('15,50 €');

    await user.click(screen.getByRole('button', { name: 'Editar' }));

    expect(onEdit).toHaveBeenCalledWith(card);
  });
});

describe('PriceInformation', () => {
  const route = (data: unknown) => ({ 'GET /prices/card-1': { data } });

  it('muestra media, mínimo y máximo de los últimos 30 días', async () => {
    mockApi(route({ prices: prices(), isStale: false, message: null }));
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByText('15,50 €')).toBeInTheDocument();
    expect(screen.getByText('10,00 €')).toBeInTheDocument();
    expect(screen.getByText('21,00 €')).toBeInTheDocument();
  });

  it('muestra los anuncios actuales enlazados y las ventas de 90 días', async () => {
    mockApi(route({ prices: prices(), isStale: false, message: null }));
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByRole('link', { name: /eBay/ })).toHaveAttribute(
      'href',
      'https://ebay.test/1',
    );
    expect(screen.getByText('Wallapop')).toBeInTheDocument();
    expect(screen.getByText('9,99 €')).toBeInTheDocument();
  });

  it('avisa si los datos pueden estar desactualizados (Req 4.9)', async () => {
    mockApi(route({ prices: prices(), isStale: true, message: 'Pueden estar desactualizados' }));
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByText('Pueden estar desactualizados')).toBeInTheDocument();
  });

  it('avisa si los precios son simulados', async () => {
    mockApi(route({ prices: prices({ isSimulated: true }), isStale: false, message: null }));
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByText(/Precios simulados/)).toBeInTheDocument();
  });

  it('sin datos de mercado lo indica (Req 4.5)', async () => {
    mockApi(route({ prices: null, isStale: false, message: 'No se han encontrado datos' }));
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByText('No se han encontrado datos')).toBeInTheDocument();
  });

  it('si la consulta falla permite reintentar', async () => {
    mockApi({ 'GET /prices/card-1': apiError(500, 'Error interno') });
    renderApp(<PriceInformation cardId="card-1" />);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});

describe('MarketHistory', () => {
  const route = (data: PriceHistoryResponse) => ({ 'GET /prices/card-1/history': { data } });

  it('avisa de que hay pocos datos históricos (Req 11.6)', async () => {
    mockApi(route(historyResponse({ notice: 'limited', message: 'Datos históricos limitados' })));
    renderApp(<MarketHistory cardId="card-1" />);

    expect(await screen.findByText('Datos históricos limitados')).toBeInTheDocument();
  });

  it('indica que no hay historial reciente (Req 11.7)', async () => {
    mockApi(
      route(
        historyResponse({
          history: [],
          notice: 'none',
          message: 'No hay historial de precios reciente disponible',
        }),
      ),
    );
    renderApp(<MarketHistory cardId="card-1" />);

    expect(
      await screen.findByText('No hay historial de precios reciente disponible'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /tabla/ })).not.toBeInTheDocument();
  });

  it('la tabla muestra todos los precios de cada día (Req 11.5)', async () => {
    mockApi(route(historyResponse()));
    const user = userEvent.setup();
    renderApp(<MarketHistory cardId="card-1" />);

    await user.click(await screen.findByRole('button', { name: 'Ver la tabla de precios' }));

    const table = await screen.findByRole('table');
    expect(within(table).getByText('12,00 € (eBay), 14,00 € (eBay)')).toBeInTheDocument();
  });

  it('espera mientras se actualizan los precios', () => {
    const api = mockApi(route(historyResponse()));
    renderApp(<MarketHistory cardId="card-1" skip />);

    expect(api.calls).toHaveLength(0);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
