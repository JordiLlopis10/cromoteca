import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, mockApi, renderApp } from '@/test/utils';
import ExportPage from './ExportPage';

const CSV = 'player,team,season,collection,acquisition_source,price,currency\n';

const statsRoute = (totalCards: number) => ({
  'GET /statistics/collection': { data: { totalCards } },
});

describe('ExportPage', () => {
  let clickedDownloads: string[];

  beforeEach(() => {
    clickedDownloads = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      clickedDownloads.push(this.download);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('muestra el botón de exportación y el número de cromos', async () => {
    mockApi(statsRoute(42));
    renderApp(<ExportPage />);

    expect(await screen.findByText('42 cromos en tu colección')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeEnabled();
  });

  it('descarga el archivo con el nombre que indica el servidor', async () => {
    mockApi({
      ...statsRoute(1),
      'GET /export/csv': {
        data: new Blob([CSV], { type: 'text/csv' }),
        headers: {
          'content-disposition': 'attachment; filename="collection_export_20260101_120000.csv"',
        },
      },
    });
    const user = userEvent.setup();
    renderApp(<ExportPage />);

    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));

    await waitFor(() => {
      expect(clickedDownloads).toEqual(['collection_export_20260101_120000.csv']);
    });
  });

  it('permite exportar una colección vacía', async () => {
    mockApi({
      ...statsRoute(0),
      'GET /export/csv': {
        data: new Blob([CSV], { type: 'text/csv' }),
        headers: { 'content-disposition': 'attachment; filename="vacia.csv"' },
      },
    });
    const user = userEvent.setup();
    renderApp(<ExportPage />);

    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));

    await waitFor(() => expect(clickedDownloads).toEqual(['vacia.csv']));
  });

  it('si falla muestra el error y permite reintentar (Req 14.9)', async () => {
    let failed = true;
    mockApi({
      ...statsRoute(1),
      'GET /export/csv': () =>
        failed
          ? apiError(500, 'Error interno')
          : {
              data: new Blob([CSV]),
              headers: { 'content-disposition': 'attachment; filename="ok.csv"' },
            },
    });
    const user = userEvent.setup();
    renderApp(<ExportPage />);

    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(await screen.findByText('No se ha podido generar la exportación.')).toBeInTheDocument();

    failed = false;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(clickedDownloads).toEqual(['ok.csv']));
    expect(screen.queryByText('No se ha podido generar la exportación.')).not.toBeInTheDocument();
  });

  it('advierte que la exportación tardará si hay más de 10.000 cromos (Req 14.7)', async () => {
    mockApi(statsRoute(10_001));
    renderApp(<ExportPage />);

    expect(await screen.findByText(/puede tardar más de 10 segundos/)).toBeInTheDocument();
  });

  it('con 10.000 cromos o menos no muestra la advertencia', async () => {
    mockApi(statsRoute(10_000));
    renderApp(<ExportPage />);

    await screen.findByText('10000 cromos en tu colección');

    expect(screen.queryByText(/puede tardar/)).not.toBeInTheDocument();
  });
});
