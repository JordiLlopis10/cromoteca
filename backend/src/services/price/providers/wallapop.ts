import type { PriceData, PriceProvider } from '../types';

/**
 * Wallapop no ofrece API pública. Este adaptador solo se activa si se define
 * WALLAPOP_API_URL, y el formato que interpreta no está respaldado por un contrato
 * público: hay que validarlo contra el servicio que se configure.
 */
export interface WallapopConfig {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

interface WallapopItem {
  price?: { amount?: number; currency?: string };
  web_slug?: string;
}

interface WallapopResponse {
  data?: { section?: { payload?: { items?: WallapopItem[] } } };
  items?: WallapopItem[];
}

export class WallapopProvider implements PriceProvider {
  readonly name = 'wallapop';
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: WallapopConfig) {
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async search(term: string, signal: AbortSignal): Promise<PriceData[]> {
    const query = new URLSearchParams({ keywords: term, source: 'search_box' });
    const response = await this.fetchImpl(`${this.config.baseUrl}/search?${query.toString()}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      throw new Error(`Wallapop respondió ${response.status}`);
    }

    const body = (await response.json()) as WallapopResponse;
    const items = body.data?.section?.payload?.items ?? body.items ?? [];
    const observedAt = new Date().toISOString();

    return items.flatMap(({ price, web_slug: slug }): PriceData[] => {
      const amount = Number(price?.amount);
      if (!price?.currency || !Number.isFinite(amount) || amount <= 0) {
        return [];
      }
      return [
        {
          amount,
          currency: price.currency,
          source: 'wallapop',
          listingType: 'listing',
          timestamp: observedAt,
          url: slug ? `https://es.wallapop.com/item/${slug}` : undefined,
        },
      ];
    });
  }
}
