import { Box, Typography } from '@mui/material';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { CardGrid } from '@/features/cards/CardGrid';
import type { Card, SearchResponse } from '@/types';

interface SearchResultsProps {
  result?: SearchResponse;
  error?: unknown;
  isLoading: boolean;
  isFetching: boolean;
  onRetry: () => void;
  onSelect: (card: Card) => void;
}

export function SearchResults({
  result,
  error,
  isLoading,
  isFetching,
  onRetry,
  onSelect,
}: SearchResultsProps) {
  if (isLoading) return <LoadingSpinner label="Buscando" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!result) return null;

  if (result.totalCount === 0) {
    return <EmptyState title={result.message ?? 'Sin resultados'} />;
  }

  return (
    <Box
      className="search-results"
      sx={{ opacity: isFetching ? 0.6 : 1, transition: 'opacity 120ms ease' }}
    >
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {result.hasMore
          ? `Mostrando los primeros ${result.cards.length} de ${result.totalCount} cromos`
          : result.totalCount === 1
            ? '1 cromo'
            : `${result.totalCount} cromos`}{' '}
        · {result.executionTime} ms
      </Typography>
      <CardGrid cards={result.cards} onSelect={onSelect} />
    </Box>
  );
}
