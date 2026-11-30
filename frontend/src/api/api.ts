import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import type { AxiosRequestConfig } from 'axios';
import type {
  AlbumPage,
  AuthResponse,
  CardGroup,
  CardListParams,
  CardListResponse,
  CollectionStatistics,
  CollectionSummary,
  GroupingCategory,
  InvestmentStatistics,
  PlayerPhoto,
  PriceHistoryResponse,
  PriceResponse,
  SearchFiltersValue,
  SearchResponse,
  User,
  WishlistItem,
  WishlistPriority,
  WishlistResponse,
  WishlistStatus,
} from '@/types';
import { client } from './client';
import { toApiError, type ApiError } from './errors';

const axiosBaseQuery = (): BaseQueryFn<AxiosRequestConfig, unknown, ApiError> => async (config) => {
  try {
    const { data } = await client.request(config);
    return { data };
  } catch (error) {
    return { error: toApiError(error) };
  }
};

interface Credentials {
  email: string;
  password: string;
}

interface NewWishlistItem {
  collectionId: string;
  sequenceNumber: number;
  priority?: WishlistPriority;
  status?: WishlistStatus;
}

/** Todo lo que cambia cuando cambia un cromo: las estadísticas se refrescan al momento. */
const CARD_DEPENDENT_TAGS = ['Card', 'Collection', 'Album', 'Wishlist', 'Statistics'] as const;

export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Card', 'Collection', 'Album', 'Wishlist', 'Statistics', 'Price'],
  endpoints: (build) => ({
    login: build.mutation<AuthResponse, Credentials>({
      query: (data) => ({ url: '/auth/login', method: 'POST', data }),
    }),
    register: build.mutation<AuthResponse, Credentials>({
      query: (data) => ({ url: '/auth/register', method: 'POST', data }),
    }),
    logout: build.mutation<{ success: boolean }, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    getSession: build.query<{ user: User }, void>({
      query: () => ({ url: '/auth/session' }),
    }),

    getCollections: build.query<CollectionSummary[], void>({
      query: () => ({ url: '/collections' }),
      transformResponse: (response: { collections: CollectionSummary[] }) => response.collections,
      providesTags: ['Collection'],
    }),
    setCollectionCover: build.mutation<CollectionSummary, { collectionId: string; image: File }>({
      query: ({ collectionId, image }) => {
        const data = new FormData();
        data.append('image', image);
        // Procesar la imagen puede llevar hasta 60 s en el servidor (Req 10.9).
        return { url: `/collections/${collectionId}/cover`, method: 'PUT', data, timeout: 70_000 };
      },
      transformResponse: (response: { collection: CollectionSummary }) => response.collection,
      invalidatesTags: ['Collection', 'Album'],
    }),
    removeCollectionCover: build.mutation<CollectionSummary, string>({
      query: (collectionId) => ({ url: `/collections/${collectionId}/cover`, method: 'DELETE' }),
      transformResponse: (response: { collection: CollectionSummary }) => response.collection,
      invalidatesTags: ['Collection', 'Album'],
    }),

    // La foto de un jugador no cambia durante la sesión: se conserva una hora en caché.
    getPlayerPhoto: build.query<PlayerPhoto | null, { name: string; team?: string }>({
      query: (params) => ({ url: '/players/photo', params }),
      transformResponse: (response: { photo: PlayerPhoto | null }) => response.photo,
      keepUnusedDataFor: 3600,
    }),

    getCards: build.query<CardListResponse, CardListParams>({
      query: (params) => ({ url: '/cards', params }),
      providesTags: ['Card'],
    }),
    getGroupedCards: build.query<CardGroup[], GroupingCategory>({
      query: (by) => ({ url: '/cards/grouped', params: { by } }),
      transformResponse: (response: { groups: CardGroup[] }) => response.groups,
      providesTags: ['Card'],
    }),
    deleteCard: build.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `/cards/${id}`, method: 'DELETE' }),
      invalidatesTags: [...CARD_DEPENDENT_TAGS],
    }),

    searchCards: build.query<SearchResponse, SearchFiltersValue>({
      query: (data) => ({ url: '/search/cards', method: 'POST', data }),
      providesTags: ['Card'],
    }),

    getPrices: build.query<PriceResponse, string>({
      query: (cardId) => ({ url: `/prices/${cardId}` }),
      providesTags: (_result, _error, cardId) => [{ type: 'Price', id: cardId }],
    }),
    getPriceHistory: build.query<PriceHistoryResponse, string>({
      query: (cardId) => ({ url: `/prices/${cardId}/history` }),
      providesTags: (_result, _error, cardId) => [{ type: 'Price', id: cardId }],
    }),

    getAlbumPage: build.query<AlbumPage, { collectionId: string; page: number }>({
      query: ({ collectionId, page }) => ({ url: `/albums/${collectionId}/pages/${page}` }),
      providesTags: ['Album'],
    }),

    getWishlist: build.query<WishlistResponse, void>({
      query: () => ({ url: '/wishlist' }),
      providesTags: ['Wishlist'],
    }),
    addToWishlist: build.mutation<{ wishlistEntry: WishlistItem }, NewWishlistItem>({
      query: (data) => ({ url: '/wishlist', method: 'POST', data }),
      invalidatesTags: ['Wishlist', 'Album'],
    }),
    updateWishlistItem: build.mutation<
      { wishlistEntry: WishlistItem },
      { id: string; priority?: WishlistPriority; status?: WishlistStatus }
    >({
      query: ({ id, ...data }) => ({ url: `/wishlist/${id}`, method: 'PUT', data }),
      invalidatesTags: ['Wishlist', 'Album'],
    }),
    removeFromWishlist: build.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `/wishlist/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Wishlist', 'Album'],
    }),
    getWishlistPrice: build.query<PriceResponse, string>({
      query: (id) => ({ url: `/wishlist/${id}/price` }),
    }),

    getCollectionStatistics: build.query<CollectionStatistics, void>({
      query: () => ({ url: '/statistics/collection' }),
      providesTags: ['Statistics'],
    }),
    getInvestmentStatistics: build.query<InvestmentStatistics, void>({
      query: () => ({ url: '/statistics/investment' }),
      providesTags: ['Statistics'],
    }),
  }),
});

export const {
  useAddToWishlistMutation,
  useDeleteCardMutation,
  useGetAlbumPageQuery,
  useGetCardsQuery,
  useGetCollectionStatisticsQuery,
  useGetCollectionsQuery,
  useGetGroupedCardsQuery,
  useGetInvestmentStatisticsQuery,
  useGetPlayerPhotoQuery,
  useGetPriceHistoryQuery,
  useGetPricesQuery,
  useGetSessionQuery,
  useGetWishlistPriceQuery,
  useGetWishlistQuery,
  useLoginMutation,
  useLogoutMutation,
  useRegisterMutation,
  useRemoveCollectionCoverMutation,
  useRemoveFromWishlistMutation,
  useSearchCardsQuery,
  useSetCollectionCoverMutation,
  useUpdateWishlistItemMutation,
} = api;

export { CARD_DEPENDENT_TAGS };
