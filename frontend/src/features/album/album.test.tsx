import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import {
  apiError,
  makeCard,
  makeCollection,
  mockApi,
  renderApp,
  type MockRoutes,
} from '@/test/utils';
import type { AlbumPage, AlbumSlot } from '@/types';
import AlbumShelfPage from './AlbumShelfPage';
import AlbumViewerPage from './AlbumViewerPage';
import { Pagination } from './Pagination';

const collection = makeCollection();

function slots(start = 1): AlbumSlot[] {
  return Array.from({ length: 9 }, (_, index) => {
    const sequenceNumber = start + index;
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
  'GET /albums/collection-1/pages/2': { data: albumPage({ currentPage: 2, slots: slots(10) }) },
  'GET /albums/collection-1/pages/3': { data: albumPage({ currentPage: 3, slots: slots(19) }) },
  ...overrides,
});

function renderViewer(route = '/album/collection-1') {
  return renderApp(
    <Routes>
      <Route path="/album" element={<AlbumShelfPage />} />
      <Route path="/album/:collectionId" element={<AlbumViewerPage />} />
    </Routes>,
    { route },
  );
}

/** Simula un móvil: sin la doble página del escritorio. */
function simulateMobileViewport() {
  const desktop = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      ...desktop(query),
      matches: query.includes('max-width'),
    })) as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = desktop;
  });
}

const firstPage = () => screen.getByRole('region', { name: 'Página 1' });

describe('AlbumViewerPage', () => {
  it('muestra 9 ranuras por página', async () => {
    mockApi(routes());
    renderViewer();

    await screen.findByAltText('Cromo de Lionel Messi');

    expect(firstPage().querySelectorAll('.album-slot')).toHaveLength(9);
  });

  it('en escritorio muestra el álbum abierto, con dos páginas enfrentadas', async () => {
    mockApi(routes());
    const { container } = renderViewer();

    expect(await screen.findByRole('button', { name: 'Ranura 10: sin cromo' })).toBeVisible();
    expect(container.querySelectorAll('.album-page')).toHaveLength(2);
    expect(screen.getByText('Páginas 1–2 de 3')).toBeInTheDocument();
  });

  it('usa la vista vertical de la foto del cromo', async () => {
    mockApi(routes());
    renderViewer();

    expect(await screen.findByAltText('Cromo de Lionel Messi')).toHaveAttribute(
      'src',
      'https://cdn.test/preview.webp',
    );
  });

  it('sin foto propia muestra la foto de referencia del jugador', async () => {
    const card = makeCard({
      sequenceNumber: 1,
      imageUrl: null,
      thumbnailUrl: null,
      optimizedUrl: null,
      previewUrl: null,
    });
    const api = mockApi(
      routes({
        'GET /albums/collection-1/pages/1': {
          data: albumPage({ slots: [{ sequenceNumber: 1, isEmpty: false, card }] }),
        },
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
      }),
    );
    renderViewer();

    const photo = await screen.findByAltText('Foto de Lionel Messi');
    expect(photo).toHaveAttribute('src', 'https://media.test/players/messi.webp');
    expect(photo).toHaveAttribute('title', 'Foto: Autora · CC BY-SA 4.0');
    expect(api.callsTo('GET /players/photo')[0]?.config.params).toEqual({
      name: 'Lionel Messi',
      team: 'Inter Miami',
    });
  });

  it('distingue las ranuras vacías de las ocupadas', async () => {
    mockApi(routes());
    renderViewer();

    await screen.findByAltText('Cromo de Lionel Messi');

    expect(firstPage().querySelectorAll('.album-slot.owned')).toHaveLength(1);
    expect(firstPage().querySelectorAll('.album-slot.empty')).toHaveLength(8);
    expect(screen.getByRole('button', { name: 'Ranura 3: sin cromo' })).toHaveTextContent('3');
  });

  it('marca las ranuras que están en la lista de deseos', async () => {
    mockApi(routes());
    renderViewer();

    const slot = await screen.findByRole('button', {
      name: 'Ranura 2: Necesitado, prioridad alta',
    });

    expect(slot).toHaveClass('wishlisted');
  });

  it('muestra el progreso de la colección con 1 decimal', async () => {
    mockApi(routes());
    renderViewer();

    expect(await screen.findByText('9 de 27 cromos')).toBeInTheDocument();
    expect(screen.getByText('33,3 %')).toBeInTheDocument();
  });

  it('pulsar una ranura vacía permite marcar el cromo como deseado', async () => {
    const api = mockApi(routes({ 'POST /wishlist': { status: 201, data: { wishlistEntry: {} } } }));
    const user = userEvent.setup();
    renderViewer();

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
    renderViewer();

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
    renderViewer();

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
    renderViewer();

    await user.click(
      await screen.findByRole('button', { name: 'Ranura 2: Necesitado, prioridad alta' }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radio', { name: 'Necesitado' })).toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: 'Quitar' }));

    await waitFor(() => expect(api.callsTo('DELETE /wishlist/wish-1')).toHaveLength(1));
  });

  it('en escritorio avanza de dos en dos páginas', async () => {
    mockApi(routes());
    const user = userEvent.setup();
    renderViewer();

    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
    expect(await screen.findByText('Fin del álbum')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('pasa página con las flechas del teclado', async () => {
    mockApi(routes());
    const user = userEvent.setup();
    renderViewer('/album/collection-1?page=3');

    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');

    expect(await screen.findByText('Páginas 1–2 de 3')).toBeInTheDocument();
  });

  it('permite saltar a otra página', async () => {
    mockApi(routes());
    const user = userEvent.setup();
    renderViewer();

    await user.click(await screen.findByRole('combobox', { name: 'Ir a' }));
    await user.click(await screen.findByRole('option', { name: 'Página 3 · N.º 19–27' }));

    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
  });

  it('una página fuera de rango lleva a la última', async () => {
    const api = mockApi(routes());
    renderViewer('/album/collection-1?page=999');

    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
    expect(api.callsTo('GET /albums/collection-1/pages/999')).toHaveLength(0);
  });

  it('abre el álbum de la colección indicada en la URL', async () => {
    const other = makeCollection({ id: 'collection-2', name: 'Panini Liga' });
    const api = mockApi({
      'GET /collections': { data: { collections: [collection, other] } },
      'GET /albums/collection-2/pages/3': {
        data: albumPage({ currentPage: 3, collectionInfo: other, slots: slots(19) }),
      },
    });
    renderViewer('/album/collection-2?page=3');

    expect(await screen.findByRole('heading', { name: 'Panini Liga' })).toBeInTheDocument();
    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
    expect(api.callsTo('GET /albums/collection-2/pages/3')).toHaveLength(1);
  });

  it('un álbum que no existe lleva de vuelta a la estantería', async () => {
    mockApi(routes());
    renderViewer('/album/otra');

    expect(await screen.findByText('Este álbum no existe')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver mis álbumes' })).toHaveAttribute('href', '/album');
  });

  it('si falla la carga permite reintentar', async () => {
    mockApi(routes({ 'GET /albums/collection-1/pages/1': apiError(500, 'Error interno') }));
    renderViewer();

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  describe('en el móvil', () => {
    simulateMobileViewport();

    it('muestra una sola página y avanza de una en una', async () => {
      mockApi(routes());
      const user = userEvent.setup();
      const { container } = renderViewer();

      await screen.findByAltText('Cromo de Lionel Messi');
      expect(container.querySelectorAll('.album-page')).toHaveLength(1);
      expect(screen.getByText('Página 1 de 3')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Siguiente' }));

      expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
      expect(
        await screen.findByRole('button', { name: 'Ranura 10: sin cromo' }),
      ).toBeInTheDocument();
    });
  });
});

describe('AlbumShelfPage', () => {
  const started = makeCollection({
    featuredPlayers: [
      { playerName: 'Pedri', team: 'Barcelona', imageUrl: 'https://cdn.test/p.webp' },
    ],
  });
  const notStarted = makeCollection({
    id: 'collection-2',
    name: 'Panini Mundial',
    publisher: 'Panini',
    season: 2022,
    ownedCards: 0,
    completionPercentage: 0,
    coverUrl: 'https://cdn.test/cover.webp',
    coverThumbnailUrl: 'https://cdn.test/cover_thumb.webp',
  });

  it('muestra primero los álbumes empezados y después el resto del catálogo', async () => {
    mockApi({ 'GET /collections': { data: { collections: [notStarted, started] } } });
    renderViewer('/album');

    const mine = await screen.findByRole('region', { name: 'Tus álbumes' });
    const others = screen.getByRole('region', { name: 'Otros álbumes del catálogo' });

    expect(
      within(mine).getByRole('link', { name: 'Abrir el álbum Topps Chrome 2024' }),
    ).toHaveAttribute('href', '/album/collection-1');
    expect(within(mine).getByText('9 de 27')).toBeInTheDocument();
    expect(
      within(others).getByRole('link', { name: 'Abrir el álbum Panini Mundial 2022' }),
    ).toBeInTheDocument();
  });

  it('usa la portada subida o compone una con los cromos del usuario', async () => {
    mockApi({ 'GET /collections': { data: { collections: [notStarted, started] } } });
    renderViewer('/album');

    expect(await screen.findByAltText('Portada de Panini Mundial')).toHaveAttribute(
      'src',
      'https://cdn.test/cover_thumb.webp',
    );
    expect(screen.getByAltText('Cromo de Pedri')).toHaveAttribute('src', 'https://cdn.test/p.webp');
  });

  it('abre el álbum al pulsar su tapa', async () => {
    mockApi(routes());
    const user = userEvent.setup();
    renderViewer('/album');

    await user.click(await screen.findByRole('link', { name: 'Abrir el álbum Topps Chrome 2024' }));

    expect(await screen.findByText('9 de 27 cromos')).toBeInTheDocument();
  });

  it('permite subir la foto de la portada', async () => {
    const api = mockApi({
      'GET /collections': { data: { collections: [started] } },
      'PUT /collections/collection-1/cover': { data: { collection: started } },
    });
    const user = userEvent.setup();
    renderViewer('/album');

    await user.click(
      await screen.findByRole('button', { name: 'Opciones de la portada de Topps Chrome' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: /Subir una portada/ }));
    await user.upload(
      screen.getByLabelText('Portada de Topps Chrome'),
      new File(['portada'], 'portada.jpg', { type: 'image/jpeg' }),
    );

    await waitFor(() => expect(api.callsTo('PUT /collections/collection-1/cover')).toHaveLength(1));
    expect(api.callsTo('PUT /collections/collection-1/cover')[0]?.config.data).toBeInstanceOf(
      FormData,
    );
  });

  it('redirige los enlaces antiguos con ?collection=', async () => {
    const api = mockApi(routes());
    renderViewer('/album?collection=collection-1&page=3');

    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument();
    expect(api.callsTo('GET /albums/collection-1/pages/3')).toHaveLength(1);
  });

  it('sin colecciones explica cómo empezar', async () => {
    mockApi({ 'GET /collections': { data: { collections: [] } } });
    renderViewer('/album');

    expect(await screen.findByText('Aún no hay colecciones')).toBeInTheDocument();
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

  it('con dos páginas a la vista avanza de dos en dos', async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    renderApp(
      <Pagination currentPage={3} totalPages={6} pagesShown={2} onPageChange={onPageChange} />,
    );

    expect(screen.getByText('Páginas 3–4 de 6')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(onPageChange.mock.calls.flat()).toEqual([1, 5]);
  });

  it('deshabilita Siguiente si la última página ya está a la vista', () => {
    renderApp(<Pagination currentPage={5} totalPages={6} pagesShown={2} onPageChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });
});
