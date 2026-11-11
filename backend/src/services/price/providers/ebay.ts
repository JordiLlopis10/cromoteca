import type { PriceData, PriceProvider } from '../types';

export interface EbayConfig {
  clientId: string;
  clientSecret: string;
  baseUrl: string;
  marketplaceId: string;
  /** Marketplace Insights da ventas reales, pero eBay exige solicitar acceso. */
  insightsEnabled: boolean;
  fetchImpl?: typeof fetch;
}

interface EbayAmount {
  value?: string;
  currency?: string;
}

interface BrowseResponse {
  itemSummaries?: Array<{ price?: EbayAmount; itemWebUrl?: string }>;
}

interface InsightsResponse {
  itemSales?: Array<{ lastSoldPrice?: EbayAmount; lastSoldDate?: string; itemWebUrl?: string }>;
}

const BROWSE_SCOPE = 'https://api.ebay.com/oauth/api_scope';
const INSIGHTS_SCOPE = 'https://api.ebay.com/oauth/api_scope/buy.marketplace.insights';
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

export class EbayProvider implements PriceProvider {
  readonly name = 'ebay';
  private token: { value: string; expiresAt: number } | null = null;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: EbayConfig) {
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private async getAccessToken(signal: AbortSignal): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) {
      return this.token.value;
    }

    const { clientId, clientSecret, baseUrl, insightsEnabled } = this.config;
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const scope = insightsEnabled ? `${BROWSE_SCOPE} ${INSIGHTS_SCOPE}` : BROWSE_SCOPE;

    const response = await this.fetchImpl(`${baseUrl}/identity/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'client_credentials', scope }),
      signal,
    });
    if (!response.ok) {
      throw new Error(`eBay OAuth respondió ${response.status}`);
    }

    const { access_token: value, expires_in: expiresIn } = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };
    this.token = { value, expiresAt: Date.now() + expiresIn * 1000 - TOKEN_EXPIRY_MARGIN_MS };
    return value;
  }

  private async get<T>(path: string, term: string, signal: AbortSignal): Promise<T> {
    const token = await this.getAccessToken(signal);
    const query = new URLSearchParams({ q: term, limit: '50' });
    const response = await this.fetchImpl(`${this.config.baseUrl}${path}?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-EBAY-C-MARKETPLACE-ID': this.config.marketplaceId,
      },
      signal,
    });
    if (!response.ok) {
      throw new Error(`eBay respondió ${response.status} en ${path}`);
    }
    return (await response.json()) as T;
  }

  private async searchListings(term: string, signal: AbortSignal): Promise<PriceData[]> {
    const { itemSummaries = [] } = await this.get<BrowseResponse>(
      '/buy/browse/v1/item_summary/search',
      term,
      signal,
    );
    const observedAt = new Date().toISOString();
    return itemSummaries.flatMap(({ price, itemWebUrl }) =>
      toPricePoint(price, 'listing', observedAt, itemWebUrl),
    );
  }

  private async searchSales(term: string, signal: AbortSignal): Promise<PriceData[]> {
    const { itemSales = [] } = await this.get<InsightsResponse>(
      '/buy/marketplace_insights/v1_beta/item_sales/search',
      term,
      signal,
    );
    return itemSales.flatMap(({ lastSoldPrice, lastSoldDate, itemWebUrl }) =>
      lastSoldDate ? toPricePoint(lastSoldPrice, 'sale', lastSoldDate, itemWebUrl) : [],
    );
  }

  async search(term: string, signal: AbortSignal): Promise<PriceData[]> {
    const [listings, sales] = await Promise.all([
      this.searchListings(term, signal),
      this.config.insightsEnabled ? this.searchSales(term, signal) : Promise.resolve([]),
    ]);
    return [...listings, ...sales];
  }
}

function toPricePoint(
  price: EbayAmount | undefined,
  listingType: PriceData['listingType'],
  timestamp: string,
  url: string | undefined,
): PriceData[] {
  const amount = Number(price?.value);
  if (!price?.currency || !Number.isFinite(amount) || amount <= 0) {
    return [];
  }
  return [{ amount, currency: price.currency, source: 'ebay', listingType, timestamp, url }];
}
