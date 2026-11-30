export type AcquisitionSource = 'purchased' | 'pack_opening';
export type WishlistPriority = 'low' | 'medium' | 'high';
export type WishlistStatus = 'wanted' | 'needed';
export type GroupingCategory = 'season' | 'collection' | 'player' | 'team';

export interface User {
  id: string;
  email: string;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  expiresAt: string;
  user: User;
}

export interface Card {
  id: string;
  userId: string;
  playerName: string;
  team: string;
  season: number;
  collectionName: string;
  collectionId: string;
  acquisitionSource: AcquisitionSource;
  purchasePrice: number | null;
  packCost: number | null;
  currency: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  optimizedUrl: string | null;
  /** Versión vertical para el álbum (400x560 como máximo, sin recortar). */
  previewUrl: string | null;
  sequenceNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Foto de referencia de un jugador (Wikimedia Commons), con su autoría. */
export interface PlayerPhoto {
  playerName: string;
  url: string;
  source: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
}

export interface FeaturedPlayer {
  playerName: string;
  team: string;
  /** Foto del cromo del usuario, si la subió. */
  imageUrl: string | null;
}

export interface Pagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
}

export interface CardListResponse {
  cards: Card[];
  pagination: Pagination;
}

export interface CardListParams {
  page?: number;
  limit?: number;
  collectionId?: string;
  season?: number;
  player?: string;
  team?: string;
}

export interface CardGroup {
  key: string;
  label: string;
  count: number;
  cards: Card[];
}

export interface CollectionSummary {
  id: string;
  name: string;
  publisher: string;
  season: number;
  totalCards: number;
  ownedCards: number;
  completionPercentage: number;
  coverUrl: string | null;
  coverThumbnailUrl: string | null;
  featuredPlayers: FeaturedPlayer[];
}

export interface SearchFiltersValue {
  playerName?: string;
  team?: string;
  season?: number;
  collectionName?: string;
  acquisitionSource?: AcquisitionSource;
}

export interface SearchResponse {
  cards: Card[];
  totalCount: number;
  hasMore: boolean;
  executionTime: number;
  message: string | null;
}

export interface PriceData {
  amount: number;
  currency: string;
  source: 'ebay' | 'wallapop' | 'vinted' | 'mock';
  listingType: 'sale' | 'listing';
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
  sales90Days: PriceData[];
  currentListings: PriceData[];
  dataAge: number;
  isSimulated: boolean;
}

export interface PriceResponse {
  prices: AggregatedPrices | null;
  isStale: boolean;
  message: string | null;
}

export interface DailyPrices {
  date: string;
  prices: PriceData[];
  average: number;
  min: number;
  max: number;
}

export interface PriceHistoryResponse {
  history: DailyPrices[];
  summary: {
    average: number;
    min: number;
    max: number;
    currency: string | null;
    count: number;
  };
  notice: 'limited' | 'none' | null;
  message: string | null;
}

export interface AlbumSlot {
  sequenceNumber: number;
  card?: Card;
  isEmpty: boolean;
  wishlistEntry?: {
    id: string;
    priority: WishlistPriority;
    status: WishlistStatus;
    addedAt: string;
  };
}

export interface AlbumPage {
  slots: AlbumSlot[];
  currentPage: number;
  totalPages: number;
  collectionInfo: CollectionSummary;
}

export interface WishlistItem {
  id: string;
  collectionId: string;
  collectionName: string;
  season: number;
  sequenceNumber: number;
  priority: WishlistPriority;
  status: WishlistStatus;
  createdAt: string;
  marketPrice?: AggregatedPrices;
}

export interface WishlistResponse {
  items: WishlistItem[];
  totalCount: number;
}

export interface CollectionStatistics {
  totalCards: number;
  cardsByAcquisition: { purchased: number; packOpening: number };
  collectionsByCompletion: Array<{
    collectionId: string;
    collectionName: string;
    season: number;
    totalCards: number;
    ownedCards: number;
    completionPercentage: number;
  }>;
  topValuableCards: Array<{ card: Card; currentMarketPrice: number }>;
  message: string | null;
  marketDataMessage: string | null;
}

export interface CurrencyInvestment {
  currency: string;
  totalInvestment: number;
  breakdown: { directPurchases: number; packOpenings: number };
}

export interface InvestmentStatistics extends CurrencyInvestment {
  byCurrency: CurrencyInvestment[];
  estimatedValue: number;
  roi: number | null;
  pricedCards: number;
}
