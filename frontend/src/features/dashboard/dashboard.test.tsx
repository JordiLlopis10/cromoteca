import { screen } from '@testing-library/react';
import { apiError, makeCard, mockApi, renderApp } from '@/test/utils';
import DashboardPage from './DashboardPage';

const collection = (completionPercentage: number) => ({
  collectionId: String(completionPercentage),
  collectionName: 'Panini Liga',
  season: 2024,
  totalCards: 10,
  ownedCards: 1,
  completionPercentage,
});

const routes = (cards = [makeCard()]) => ({
  'GET /statistics/collection': {
    data: {
      totalCards: 42,
      cardsByAcquisition: { purchased: 12, packOpening: 30 },
      collectionsByCompletion: [collection(20), collection(40)],
      topValuableCards: [],
      message: null,
      marketDataMessage: null,
    },
  },
  'GET /statistics/investment': {
    data: {
      currency: 'EUR',
      totalInvestment: 150.75,
      breakdown: { directPurchases: 120.5, packOpenings: 30.25 },
      byCurrency: [],
      estimatedValue: 0,
      roi: null,
      pricedCards: 0,
    },
  },
  'GET /cards': {
    data: { cards, pagination: { currentPage: 1, totalPages: 1, totalCount: cards.length } },
  },
});

describe('DashboardPage', () => {
  it('muestra las cifras principales', async () => {
    mockApi(routes());
    renderApp(<DashboardPage />);

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('150,75 €')).toBeInTheDocument();
    expect(screen.getByText('30,0 %')).toBeInTheDocument();
  });

  it('muestra los 10 últimos cromos', async () => {
    const api = mockApi(routes());
    renderApp(<DashboardPage />);

    expect(await screen.findByAltText('Cromo de Lionel Messi')).toBeInTheDocument();
    expect(api.callsTo('GET /cards')[0]?.config.params).toEqual({ page: 1, limit: 10 });
  });

  it('ofrece los accesos rápidos', async () => {
    mockApi(routes());
    renderApp(<DashboardPage />);

    expect(screen.getByRole('link', { name: 'Añadir cromo' })).toHaveAttribute(
      'href',
      '/cards?new=1',
    );
    expect(screen.getByRole('link', { name: 'Mis álbumes' })).toHaveAttribute('href', '/album');
    expect(screen.getByRole('link', { name: 'Buscar' })).toHaveAttribute('href', '/search');
    await screen.findByText('42');
  });

  it('con la colección vacía invita a empezar', async () => {
    mockApi(routes([]));
    renderApp(<DashboardPage />);

    expect(await screen.findByText('Tu colección está vacía')).toBeInTheDocument();
  });

  it('si fallan las estadísticas sigue mostrando los cromos', async () => {
    mockApi({ ...routes(), 'GET /statistics/collection': apiError(500, 'Error interno') });
    renderApp(<DashboardPage />);

    expect(await screen.findByText('Error interno')).toBeInTheDocument();
    expect(await screen.findByAltText('Cromo de Lionel Messi')).toBeInTheDocument();
  });
});
