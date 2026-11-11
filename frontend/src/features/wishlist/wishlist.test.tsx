import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, mockApi, renderApp, type MockRoutes } from '@/test/utils';
import type { WishlistItem } from '@/types';
import WishlistPage from './WishlistPage';

function item(overrides: Partial<WishlistItem> = {}): WishlistItem {
  return {
    id: 'wish-1',
    collectionId: 'collection-1',
    collectionName: 'Panini Liga',
    season: 2024,
    sequenceNumber: 12,
    priority: 'high',
    status: 'wanted',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const priceData = (average: number) => ({
  prices: {
    currency: 'EUR',
    last30Days: { sales: [], listings: [], average, min: average, max: average },
    sales90Days: [],
    currentListings: [],
    dataAge: 0,
    isSimulated: false,
  },
  isStale: false,
  message: null,
});

const routes = (items: WishlistItem[], overrides: MockRoutes = {}): MockRoutes => ({
  'GET /wishlist': { data: { items, totalCount: items.length } },
  ...Object.fromEntries(
    items.map(({ id }) => [`GET /wishlist/${id}/price`, { data: priceData(8.5) }]),
  ),
  ...overrides,
});

describe('WishlistPage', () => {
  it('muestra colección, número, estado, prioridad y precio', async () => {
    mockApi(routes([item()]));
    renderApp(<WishlistPage />);

    expect(await screen.findByText('N.º 12')).toBeInTheDocument();
    expect(screen.getByText('Panini Liga 2024')).toBeInTheDocument();
    expect(screen.getByText('Deseado')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Prioridad' })).toHaveTextContent('Alta');
    expect(await screen.findByText('8,50 €')).toBeInTheDocument();
  });

  it('usa el precio ya conocido sin volver a consultarlo', async () => {
    const known = item({ marketPrice: priceData(3).prices as WishlistItem['marketPrice'] });
    const api = mockApi(routes([known]));
    renderApp(<WishlistPage />);

    expect(await screen.findByText('3,00 €')).toBeInTheDocument();
    expect(api.callsTo('GET /wishlist/wish-1/price')).toHaveLength(0);
  });

  it('indica si el precio no está disponible (Req 12.9)', async () => {
    mockApi(
      routes([item()], {
        'GET /wishlist/wish-1/price': {
          data: { prices: null, isStale: false, message: 'Sin datos' },
        },
      }),
    );
    renderApp(<WishlistPage />);

    expect(await screen.findByText('Precio no disponible para este cromo')).toBeInTheDocument();
  });

  it('un fallo al consultar el precio no rompe la lista', async () => {
    mockApi(routes([item()], { 'GET /wishlist/wish-1/price': apiError(500, 'Error') }));
    renderApp(<WishlistPage />);

    expect(await screen.findByText('Precio no disponible para este cromo')).toBeInTheDocument();
    expect(screen.getByText('N.º 12')).toBeInTheDocument();
  });

  it('filtra por prioridad sin recargar', async () => {
    const items = [
      item({ id: 'a', sequenceNumber: 1, priority: 'high' }),
      item({ id: 'b', sequenceNumber: 2, priority: 'low' }),
    ];
    const api = mockApi(routes(items));
    const user = userEvent.setup();
    renderApp(<WishlistPage />);
    await screen.findByText('N.º 1');

    await user.click(screen.getByRole('button', { name: 'Baja' }));

    expect(screen.getByText('N.º 2')).toBeInTheDocument();
    expect(screen.queryByText('N.º 1')).not.toBeInTheDocument();
    expect(api.callsTo('GET /wishlist')).toHaveLength(1);
  });

  it('informa si ningún cromo tiene esa prioridad', async () => {
    mockApi(routes([item({ priority: 'high' })]));
    const user = userEvent.setup();
    renderApp(<WishlistPage />);
    await screen.findByText('N.º 12');

    await user.click(screen.getByRole('button', { name: 'Media' }));

    expect(screen.getByText('No hay cromos con esta prioridad')).toBeInTheDocument();
  });

  it('cambia la prioridad', async () => {
    const api = mockApi(
      routes([item()], { 'PUT /wishlist/wish-1': { data: { wishlistEntry: item() } } }),
    );
    const user = userEvent.setup();
    renderApp(<WishlistPage />);

    await user.click(await screen.findByRole('combobox', { name: 'Prioridad' }));
    await user.click(await screen.findByRole('option', { name: 'Baja' }));

    await waitFor(() => {
      expect(api.bodyOf('PUT /wishlist/wish-1')).toEqual({ priority: 'low' });
    });
  });

  it('quita un cromo de la lista', async () => {
    const api = mockApi(
      routes([item()], { 'DELETE /wishlist/wish-1': { data: { success: true } } }),
    );
    const user = userEvent.setup();
    renderApp(<WishlistPage />);

    await user.click(await screen.findByRole('button', { name: 'Quitar el cromo 12 de la lista' }));

    await waitFor(() => expect(api.callsTo('DELETE /wishlist/wish-1')).toHaveLength(1));
  });

  it('con la lista vacía invita a ir al álbum', async () => {
    mockApi(routes([]));
    renderApp(<WishlistPage />);

    expect(await screen.findByText('Tu lista de deseos está vacía')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al álbum' })).toHaveAttribute('href', '/album');
  });

  it('solo consulta el precio de los cromos de la página visible', async () => {
    const items = Array.from({ length: 30 }, (_, index) =>
      item({ id: `w${index}`, sequenceNumber: index + 1 }),
    );
    const api = mockApi(routes(items));
    renderApp(<WishlistPage />);

    await screen.findByText('N.º 1');
    await waitFor(() => {
      expect(api.calls.filter(({ key }) => key.endsWith('/price'))).toHaveLength(24);
    });
  });

  it('avisa si hay más de 500 cromos (Req 12.2)', async () => {
    mockApi({
      'GET /wishlist': { data: { items: [], totalCount: 501 } },
    });
    renderApp(<WishlistPage />);

    expect(await screen.findByText(/500 cromos más recientes/)).toBeInTheDocument();
  });
});
