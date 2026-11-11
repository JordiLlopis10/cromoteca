import { EbayProvider } from '../../src/services/price/providers/ebay';
import { MockPriceProvider } from '../../src/services/price/providers/mock';
import { VintedProvider } from '../../src/services/price/providers/vinted';
import { WallapopProvider } from '../../src/services/price/providers/wallapop';

const signal = new AbortController().signal;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function ebayFetch(routes: Record<string, unknown>) {
  return jest.fn(async (url: string | URL | Request) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith('/oauth2/token')) {
      return jsonResponse({ access_token: 'token-1', expires_in: 7200 });
    }
    const body = routes[path];
    return body ? jsonResponse(body) : jsonResponse({}, 404);
  });
}

const ebayConfig = {
  clientId: 'id',
  clientSecret: 'secret',
  baseUrl: 'https://api.ebay.test',
  marketplaceId: 'EBAY_ES',
  insightsEnabled: false,
};

const browseResponse = {
  itemSummaries: [
    { price: { value: '12.50', currency: 'EUR' }, itemWebUrl: 'https://ebay.test/1' },
    { price: { value: '0', currency: 'EUR' } },
    { itemWebUrl: 'https://ebay.test/sin-precio' },
  ],
};

describe('EbayProvider', () => {
  const BROWSE = '/buy/browse/v1/item_summary/search';
  const INSIGHTS = '/buy/marketplace_insights/v1_beta/item_sales/search';

  it('interpreta los anuncios y descarta los que no tienen un precio válido', async () => {
    const fetchImpl = ebayFetch({ [BROWSE]: browseResponse });
    const provider = new EbayProvider({ ...ebayConfig, fetchImpl: fetchImpl as typeof fetch });

    const prices = await provider.search('Messi Topps', signal);

    expect(prices).toEqual([
      expect.objectContaining({
        amount: 12.5,
        currency: 'EUR',
        source: 'ebay',
        listingType: 'listing',
        url: 'https://ebay.test/1',
      }),
    ]);
  });

  it('se autentica y envía el marketplace configurado', async () => {
    const fetchImpl = ebayFetch({ [BROWSE]: browseResponse });
    const provider = new EbayProvider({ ...ebayConfig, fetchImpl: fetchImpl as typeof fetch });

    await provider.search('Messi Topps', signal);

    const [tokenCall, searchCall] = fetchImpl.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(new Headers(tokenCall?.[1].headers).get('Authorization')).toBe(
      `Basic ${Buffer.from('id:secret').toString('base64')}`,
    );
    const headers = new Headers(searchCall?.[1].headers);
    expect(headers.get('Authorization')).toBe('Bearer token-1');
    expect(headers.get('X-EBAY-C-MARKETPLACE-ID')).toBe('EBAY_ES');
    expect(String(searchCall?.[0])).toContain('q=Messi+Topps');
  });

  it('reutiliza el token de acceso mientras es válido', async () => {
    const fetchImpl = ebayFetch({ [BROWSE]: browseResponse });
    const provider = new EbayProvider({ ...ebayConfig, fetchImpl: fetchImpl as typeof fetch });

    await provider.search('a', signal);
    await provider.search('b', signal);

    const tokenCalls = fetchImpl.mock.calls.filter(([url]) => String(url).includes('oauth2'));
    expect(tokenCalls).toHaveLength(1);
  });

  it('con Marketplace Insights incluye ventas reales con su fecha', async () => {
    const fetchImpl = ebayFetch({
      [BROWSE]: { itemSummaries: [] },
      [INSIGHTS]: {
        itemSales: [
          {
            lastSoldPrice: { value: '30.00', currency: 'EUR' },
            lastSoldDate: '2026-05-01T10:00:00.000Z',
            itemWebUrl: 'https://ebay.test/2',
          },
        ],
      },
    });
    const provider = new EbayProvider({
      ...ebayConfig,
      insightsEnabled: true,
      fetchImpl: fetchImpl as typeof fetch,
    });

    const prices = await provider.search('Messi', signal);

    expect(prices).toEqual([
      expect.objectContaining({
        amount: 30,
        listingType: 'sale',
        timestamp: '2026-05-01T10:00:00.000Z',
      }),
    ]);
  });

  it('propaga los errores de la API', async () => {
    const fetchImpl = ebayFetch({});
    const provider = new EbayProvider({ ...ebayConfig, fetchImpl: fetchImpl as typeof fetch });

    await expect(provider.search('Messi', signal)).rejects.toThrow('eBay respondió 404');
  });
});

describe('WallapopProvider', () => {
  it('interpreta los anuncios y construye la URL del artículo', async () => {
    const fetchImpl = jest.fn(async () =>
      jsonResponse({
        data: {
          section: {
            payload: {
              items: [{ price: { amount: 8, currency: 'EUR' }, web_slug: 'cromo-messi-123' }],
            },
          },
        },
      }),
    );
    const provider = new WallapopProvider({
      baseUrl: 'https://wallapop.test',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(provider.search('Messi', signal)).resolves.toEqual([
      expect.objectContaining({
        amount: 8,
        source: 'wallapop',
        listingType: 'listing',
        url: 'https://es.wallapop.com/item/cromo-messi-123',
      }),
    ]);
  });

  it('no falla con una respuesta sin resultados', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({}));
    const provider = new WallapopProvider({
      baseUrl: 'https://wallapop.test',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(provider.search('Messi', signal)).resolves.toEqual([]);
  });

  it('propaga los errores HTTP', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({}, 503));
    const provider = new WallapopProvider({
      baseUrl: 'https://wallapop.test',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(provider.search('Messi', signal)).rejects.toThrow('Wallapop respondió 503');
  });
});

describe('VintedProvider', () => {
  it('interpreta los anuncios con el importe como texto', async () => {
    const fetchImpl = jest.fn(async () =>
      jsonResponse({
        items: [
          { price: { amount: '5.0', currency_code: 'EUR' }, url: 'https://vinted.test/1' },
          { price: { amount: 'gratis', currency_code: 'EUR' } },
        ],
      }),
    );
    const provider = new VintedProvider({
      baseUrl: 'https://vinted.test',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(provider.search('Messi', signal)).resolves.toEqual([
      expect.objectContaining({ amount: 5, source: 'vinted', url: 'https://vinted.test/1' }),
    ]);
  });
});

describe('MockPriceProvider', () => {
  it('es determinista para un mismo término', async () => {
    const provider = new MockPriceProvider();
    const [first, second] = await Promise.all([provider.search('Messi'), provider.search('Messi')]);

    expect(first.map((point) => point.amount)).toEqual(second.map((point) => point.amount));
  });

  it('marca sus datos con la fuente mock', async () => {
    const prices = await new MockPriceProvider().search('Messi');
    expect(prices.every((point) => point.source === 'mock')).toBe(true);
  });
});
