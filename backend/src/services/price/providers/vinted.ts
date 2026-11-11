import type { PriceData, PriceProvider } from '../types';

/**
 * Vinted no ofrece una API pública de búsqueda. Este adaptador solo se activa si se
 * define VINTED_API_URL, y el formato que interpreta no está respaldado por un contrato
 * público: hay que validarlo contra el servicio que se configure.
 */
export interface VintedConfig {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

interface VintedItem {
  price?: { amount?: string | number; currency_code?: string };
  url?: string;
}

interface VintedResponse {
  items?: VintedItem[];
}

export class VintedProvider implements PriceProvider {
  readonly name = 'vinted';
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: VintedConfig) {
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async search(term: string, signal: AbortSignal): Promise<PriceData[]> {
    const query = new URLSearchParams({ search_text: term, per_page: '50' });
    const response = await this.fetchImpl(
      `${this.config.baseUrl}/catalog/items?${query.toString()}`,
      { headers: { Accept: 'application/json' }, signal },
    );
    if (!response.ok) {
      throw new Error(`Vinted respondió ${response.status}`);
    }

    const { items = [] } = (await response.json()) as VintedResponse;
    const observedAt = new Date().toISOString();

    return items.flatMap(({ price, url }): PriceData[] => {
      const amount = Number(price?.amount);
      if (!price?.currency_code || !Number.isFinite(amount) || amount <= 0) {
        return [];
      }
      return [
        {
          amount,
          currency: price.currency_code,
          source: 'vinted',
          listingType: 'listing',
          timestamp: observedAt,
          url,
        },
      ];
    });
  }
}
