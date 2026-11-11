import { screen } from '@testing-library/react';
import { apiError, makeCard, mockApi, renderApp } from '@/test/utils';
import type { CollectionStatistics, InvestmentStatistics } from '@/types';
import StatisticsPage from './StatisticsPage';

const statistics = (overrides: Partial<CollectionStatistics> = {}): CollectionStatistics => ({
  totalCards: 42,
  cardsByAcquisition: { purchased: 12, packOpening: 30 },
  collectionsByCompletion: [
    {
      collectionId: 'c1',
      collectionName: 'Panini Liga',
      season: 2024,
      totalCards: 90,
      ownedCards: 30,
      completionPercentage: 33.3,
    },
  ],
  topValuableCards: [
    { card: makeCard({ id: 'a', playerName: 'Lamine Yamal' }), currentMarketPrice: 80.5 },
    { card: makeCard({ id: 'b', playerName: 'Pedri' }), currentMarketPrice: 40 },
  ],
  message: null,
  marketDataMessage: null,
  ...overrides,
});

const investment = (overrides: Partial<InvestmentStatistics> = {}): InvestmentStatistics => ({
  currency: 'EUR',
  totalInvestment: 150.75,
  breakdown: { directPurchases: 120.5, packOpenings: 30.25 },
  byCurrency: [
    {
      currency: 'EUR',
      totalInvestment: 150.75,
      breakdown: { directPurchases: 120.5, packOpenings: 30.25 },
    },
  ],
  estimatedValue: 200,
  roi: 32.7,
  pricedCards: 2,
  ...overrides,
});

const routes = (
  collection: Partial<CollectionStatistics> = {},
  money: Partial<InvestmentStatistics> = {},
) => ({
  'GET /statistics/collection': { data: statistics(collection) },
  'GET /statistics/investment': { data: investment(money) },
});

describe('StatisticsPage', () => {
  it('muestra los conteos de la colección', async () => {
    mockApi(routes());
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
  });

  it('muestra la completitud con 1 decimal y su barra', async () => {
    mockApi(routes());
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('33,3 %')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Panini Liga: 33.3 %' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Panini Liga 2024/ })).toHaveAttribute(
      'href',
      '/album?collection=c1&page=1',
    );
  });

  it('muestra la inversión con 2 decimales y su desglose', async () => {
    mockApi(routes());
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('150,75 €')).toBeInTheDocument();
    expect(screen.getByText('120,50 €')).toBeInTheDocument();
    expect(screen.getByText('30,25 €')).toBeInTheDocument();
  });

  it('separa la inversión si hay varias monedas', async () => {
    const usd = { directPurchases: 10, packOpenings: 0 };
    mockApi(
      routes(
        {},
        {
          byCurrency: [
            investment().byCurrency[0]!,
            { currency: 'USD', totalInvestment: 10, breakdown: usd },
          ],
        },
      ),
    );
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('Inversión total en EUR')).toBeInTheDocument();
    expect(screen.getByText('Inversión total en USD')).toBeInTheDocument();
  });

  it('muestra los cromos más valiosos con su precio', async () => {
    mockApi(routes());
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('Lamine Yamal')).toBeInTheDocument();
    expect(screen.getByText('80,50 €')).toBeInTheDocument();
  });

  it('indica si no hay datos de mercado (Req 15.11)', async () => {
    mockApi(
      routes(
        {
          topValuableCards: [],
          marketDataMessage: 'Los datos de precios de mercado no están disponibles',
        },
        { estimatedValue: 0, roi: null, pricedCards: 0 },
      ),
    );
    renderApp(<StatisticsPage />);

    expect(
      await screen.findByText('Los datos de precios de mercado no están disponibles'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Sin datos')).toHaveLength(2);
  });

  it('con la colección vacía muestra ceros y el aviso (Req 15.13)', async () => {
    mockApi(
      routes({
        totalCards: 0,
        cardsByAcquisition: { purchased: 0, packOpening: 0 },
        collectionsByCompletion: [],
        topValuableCards: [],
        message: 'Tu colección está vacía',
      }),
    );
    renderApp(<StatisticsPage />);

    expect(await screen.findByText('Tu colección está vacía')).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(3);
  });

  it('si falla la carga permite reintentar', async () => {
    mockApi({
      ...routes(),
      'GET /statistics/collection': apiError(500, 'Error interno'),
    });
    renderApp(<StatisticsPage />);

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
