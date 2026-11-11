import { Box, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetAlbumPageQuery, useGetCollectionsQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import { CardDetailModal } from '@/features/cards/CardDetailModal';
import { CardFormDialog } from '@/features/cards/CardFormDialog';
import { chartColors } from '@/theme';
import type { AlbumSlot, Card, CollectionSummary } from '@/types';
import { formatPercentage } from '@/utils/format';
import { AlbumGrid } from './AlbumGrid';
import { CollectionSelector } from './CollectionSelector';
import { Pagination } from './Pagination';
import { WishlistSlotDialog } from './WishlistSlotDialog';

function defaultCollection(collections: CollectionSummary[]): CollectionSummary | undefined {
  return collections.find((collection) => collection.ownedCards > 0) ?? collections[0];
}

export default function AlbumViewerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data: collections,
    error: collectionsError,
    isLoading: loadingCollections,
    refetch: refetchCollections,
  } = useGetCollectionsQuery();

  const selectedId = searchParams.get('collection');
  const collection =
    collections?.find(({ id }) => id === selectedId) ?? defaultCollection(collections ?? []);
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const { data, error, isFetching, refetch } = useGetAlbumPageQuery(
    { collectionId: collection?.id ?? '', page },
    { skip: !collection },
  );

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AlbumSlot | null>(null);

  const goTo = (collectionId: string, nextPage: number) =>
    setSearchParams({ collection: collectionId, page: String(nextPage) });

  if (loadingCollections) return <LoadingSpinner size="large" fullPage />;
  if (collectionsError) {
    return <ErrorState error={collectionsError} onRetry={() => void refetchCollections()} />;
  }
  if (!collections || !collection) {
    return (
      <>
        <PageHeader title="Álbum digital" />
        <EmptyState
          title="Aún no hay colecciones"
          description="Añade tu primer cromo y su colección aparecerá aquí."
        />
      </>
    );
  }

  const info = data?.collectionInfo ?? collection;

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2, md: 4 },
          justifyContent: 'center',
          alignItems: 'start',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 600px)' },
        }}
      >
        <Stack spacing={2}>
          <Typography variant="h1" component="h1">
            Álbum digital
          </Typography>
          <CollectionSelector
            collections={collections}
            value={collection.id}
            onChange={(collectionId) => goTo(collectionId, 1)}
          />
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2">
                {info.ownedCards} de {info.totalCards} cromos
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {formatPercentage(info.completionPercentage)}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={info.completionPercentage}
              aria-label={`Colección completada al ${info.completionPercentage} %`}
              sx={{
                height: 8,
                backgroundColor: chartColors.seriesTrack,
                '& .MuiLinearProgress-bar': { backgroundColor: chartColors.series },
              }}
            />
          </Box>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ display: { xs: 'none', md: 'block' } }}
          >
            Pulsa una ranura vacía para marcar ese cromo como deseado o necesitado.
          </Typography>
        </Stack>

        <Stack spacing={1}>
          {error ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : !data ? (
            <LoadingSpinner size="large" />
          ) : (
            <>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 1.5, sm: 2.5 },
                  borderRadius: 2,
                  background: 'linear-gradient(90deg, #EFE7D3 0, #FAF4E6 28px, #FAF4E6 100%)',
                  boxShadow: 'inset 0 0 0 1px #E3DBC9, 0 2px 6px rgba(70, 55, 20, 0.14)',
                  opacity: isFetching ? 0.7 : 1,
                  transition: 'opacity 120ms ease',
                }}
              >
                <AlbumGrid
                  slots={data.slots}
                  onCardClick={setSelectedCard}
                  onEmptySlotClick={setSelectedSlot}
                />
              </Paper>
              <Pagination
                currentPage={data.currentPage}
                totalPages={data.totalPages}
                onPageChange={(nextPage) => goTo(collection.id, nextPage)}
              />
            </>
          )}
        </Stack>
      </Box>

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
          onEdit={(card) => {
            setSelectedCard(null);
            setEditingCard(card);
          }}
        />
      )}
      {editingCard && (
        <CardFormDialog open card={editingCard} onClose={() => setEditingCard(null)} />
      )}
      {selectedSlot && (
        <WishlistSlotDialog
          slot={selectedSlot}
          collection={collection}
          onClose={() => setSelectedSlot(null)}
        />
      )}
    </>
  );
}
