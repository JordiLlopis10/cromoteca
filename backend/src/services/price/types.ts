export type PriceSource = 'ebay' | 'wallapop' | 'vinted' | 'mock';
export type ListingType = 'sale' | 'listing';

export interface PriceData {
  amount: number;
  currency: string;
  source: PriceSource;
  listingType: ListingType;
  /** ISO 8601. En ventas, la fecha de venta; en anuncios, cuándo se observó. */
  timestamp: string;
  url?: string;
}

export interface AggregatedPrices {
  currency: string;
  last30Days: {
    sales: PriceData[];
    listings: PriceData[];
    average: number;
    min: number;
    max: number;
  };
  /** Ventas de los últimos 90 días (Req 4.6). */
  sales90Days: PriceData[];
  currentListings: PriceData[];
  /** Segundos desde la última actualización. */
  dataAge: number;
  /** true si los datos los ha generado el proveedor simulado. */
  isSimulated: boolean;
}

export interface PriceResult {
  prices: AggregatedPrices | null;
  isStale: boolean;
  message: string | null;
}

export interface PriceProvider {
  readonly name: PriceSource;
  search(term: string, signal: AbortSignal): Promise<PriceData[]>;
}
