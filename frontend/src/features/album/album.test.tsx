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
import type { AlbumPage, AlbumSlot } from '@/types';
import AlbumViewerPage from './AlbumViewerPage';
import { Pagination } from './Pagination';

const collection = makeCollection();

function slots(): AlbumSlot[] {
  return Array.from({ length: 9 }, (_, index) => {
    const sequenceNumber = index + 1;
    if (sequenceNumber === 1) {
      return { sequenceNumber, isEmpty: false, card: makeCard({ sequenceNumber }) };
    }
    if (sequenceNumber === 2) {
      return {
        sequenceNumber,
        isEmpty: true,
        wishlistEntry: {
          id: 'wish-1',
          priority: 'high',
          status: 'needed',
          addedAt: '2026-01-01T00:00:00.000Z',
        },
      };
    }
    return { sequenceNumber, isEmpty: true };
  });
}

const albumPage = (overrides: Partial<AlbumPage> = {}): AlbumPage => ({
  slots: slots(),
  currentPage: 1,
  totalPages: 3,
  collectionInfo: collection,
  ...overrides,
});

const routes = (overrides: MockRoutes = {}): MockRoutes => ({
  'GET /collections': { data: { collections: [collection] } },
  'GET /albums/collection-1/pages/1': { data: albumPage() },
  ...overrides,
});

describe('AlbumViewerPage', () => {
  it('muestra 9 ranuras por página', async () => {
    mockApi(routes());
    const { container } = renderApp(<AlbumViewerPage />);

    await screen.findByAltText('Cromo de Lionel Messi');

    expect(container.querySelectorAll('.album-slot')).toHaveLength(9);
  });

  it('muestra la miniatura de los cromos que se tienen', async () => {
    mockApi(routes());
    renderApp(<AlbumViewerPage />);

    expect(await screen.findByAltText('Cromo de Lionel Messi')).toHaveAttribute(
      'src',
      'https://cdn.test/thumb.webp',
    );
  });

  it('distingue las ranuras vacías de las ocupadas', async () => {
    mockApi(routes());
    const { container } = renderApp(<AlbumViewerPage />);

    await screen.findByAltText('Cromo de Lionel Messi');

    expect(container.querySelectorAll('.album-slot.owned')).toHaveLength(1);
    expect(container.querySelectorAll('.album-slot.empty')).toHaveLength(8);
    expect(screen.getByRole('button', { name: 'Ranura 3: sin cromo' })).toHaveTextContent('3');
  });

  it('marca las ranuras que están en la lista de deseos', async () => {
    mockApi(routes());
    renderApp(<AlbumViewerPage />);

    const slot = await screen.findByRole('button', {
      name: 'Ranura 2: Necesitado, prioridad alta',
    });

    expect(slot).toHaveClass('wishlisted');
  });

  it('muestra el progreso de la colección con 1 decimal', async () => {
    mockApi(routes());
    renderApp(<AlbumViewerPage />);

    expect(await screen.findByText('9 de 27 cromos')).toBeInTheDocument();
    expect(screen.getByText('33,3 %')).toBeInTheDocument();
  });

  it('pulsar una ranura vacía permite marcar el cromo como deseado', async () => {
    const api = mockApi(routes({ 'POST /wishlist': { status: 201, data: { wishlistEntry: {} } } }));
    const user = userEvent.setup();
    renderApp(<AlbumViewerPage />);

    await user.click(await screen.findByRole('button', { name: 'Ranura 3: sin cromo' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Añadir a la lista' }));

    await waitFor(() => expect(api.callsTo('POST /wishlist')).toHaveLength(1));
    expect(api.bodyOf('POST /wishlist')).toEqual({
      collectionId: 'collection-1',
      sequenceNumber: 3,
      status: 'wanted',
      priority: 'medium',
    });
  });

  it('permite marcarlo como necesitado con otra prioridad', async () => {
    const api = mockApi(routes({ 'POST /wishlist': { status: 201, data: { wishlistEntry: {} } } }));
    const user = userEvent.setup();
    renderApp(<AlbumViewerPage />);

    await user.click(await screen.findByRole('button', { name: 'Ranura 3: sin cromo' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Necesitado' }));
    await user.click(within(dialog).getByRole('combobox', { name: 'Prioridad' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    await user.click(within(dialog).getByRole('button', { name: 'Añadir a la lista' }));

    await waitFor(() => {
      expect(api.bodyOf('POST /wishlist')).toMatchObject({ status: 'needed', priority: 'high' });
    });
  });

  it('muestra el aviso del backend si no se puede añadir', async () => {
    mockApi(
      routes({ 'POST /wishlist': apiError(409, 'Este cromo ya está en tu lista de deseos') }),
    );
    const user = userEvent.setup();
    renderApp(<AlbumViewerPage />);

    await user.click(await screen.findByRole('button', { name: 'Ranura 3: sin cromo' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Añadir a la lista' }));

    expect(
      await within(dialog).findByText('Este cromo ya está en tu lista de deseos'),
    ).toBeInTheDocument();
  });

  it('una ranura ya marcada permite cambiarla o quitarla', async () => {
    const api = mockApi(routes({ 'DELETE /wishlist/wish-1': { data: { success: true } } }));
    const user = userEvent.setup();
    renderApp(<AlbumViewerPage />);

    await user.click(
      await screen.findByRole('button', { name: 'Ranura 2: Necesitado, prioridad alta' }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radio', { name: 'Necesitado' })).toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: 'Quitar' }));

    await waitFor(() => expect(api.callsTo('DELETE /wishlist/wish-1')).toHaveLength(1));
  });

  it('navega a la página siguiente', async () => {
    mockApi(
      routes({
        'GET /albums/collection-1/pages/2': {
          data: albumPage({
            currentPage: 2,
            slots: [{ sequenceNumber: 10, isEmpty: true }],
          }),
        },
      }),
    );
    const user = userEvent.setup();
    renderApp(<AlbumViewerPage />);

    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ranura 10: sin cromo' })).toBeInTheDocument();
  });

  it('abre el álbum de la colección indicada en la URL', async () => {
    const other = makeCollection({ id: 'collection-2', name: 'Panini Liga' });
    const api = mockApi({
      'GET /collections': { data: { collections: [collection, other] } },
      'GET /albums/collection-2/pages/2': {
        data: albumPage({ currentPage: 2, collectionInfo: other }),
      },
    });
    renderApp(<AlbumViewerPage />, { route: '/album?collection=collection-2&page=2' });

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(api.callsTo('GET /albums/collection-2/pages/2')).toHaveLength(1);
  });

  it('sin colecciones explica cómo empezar', async () => {
    mockApi({ 'GET /collections': { data: { collections: [] } } });
    renderApp(<AlbumViewerPage />);

    expect(await screen.findByText('Aún no hay colecciones')).toBeInTheDocument();
  });

  it('si falla la carga permite reintentar', async () => {
    mockApi(routes({ 'GET /albums/collection-1/pages/1': apiError(500, 'Error interno') }));
    renderApp(<AlbumViewerPage />);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});

describe('Pagination', () => {
  it('muestra la página actual y el total (Req 5.12)', () => {
    renderApp(<Pagination currentPage={2} totalPages={5} onPageChange={vi.fn()} />);
    expect(screen.getByText('Página 2 de 5')).toBeInTheDocument();
  });

  it('deshabilita Anterior en la primera página (Req 5.10)', () => {
    renderApp(<Pagination currentPage={1} totalPages={5} onPageChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled();
  });

  it('deshabilita Siguiente en la última página (Req 5.11)', () => {
    renderApp(<Pagination currentPage={5} totalPages={5} onPageChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Anterior' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('avisa de la página elegida', async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    renderApp(<Pagination currentPage={2} totalPages={5} onPageChange={onPageChange} />);

    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onPageChange.mock.calls.flat()).toEqual([1, 3]);
  });
});
