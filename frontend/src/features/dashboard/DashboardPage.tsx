import AddIcon from '@mui/icons-material/Add';
import AutoStoriesIcon from '@mui/icons-material/AutoStories';
import SearchIcon from '@mui/icons-material/Search';
import { Box, Button, Typography } from '@mui/material';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetCardsQuery,
  useGetCollectionStatisticsQuery,
  useGetInvestmentStatisticsQuery,
} from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import { StatTile } from '@/components/StatTile';
import { CardDetailModal } from '@/features/cards/CardDetailModal';
import { CardFormDialog } from '@/features/cards/CardFormDialog';
import { CardGrid } from '@/features/cards/CardGrid';
import type { Card, CollectionStatistics } from '@/types';
import { formatMoney, formatPercentage } from '@/utils/format';

const RECENT_CARDS = 10;

function averageCompletion(statistics: CollectionStatistics): number {
  const collections = statistics.collectionsByCompletion;
  if (collections.length === 0) return 0;
  const total = collections.reduce(
    (sum, { completionPercentage }) => sum + completionPercentage,
    0,
  );
  return total / collections.length;
}

export default function DashboardPage() {
  const statistics = useGetCollectionStatisticsQuery();
  const investment = useGetInvestmentStatisticsQuery();
  const recent = useGetCardsQuery({ page: 1, limit: RECENT_CARDS });
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button component={Link} to="/cards?new=1" variant="contained" startIcon={<AddIcon />}>
              Añadir cromo
            </Button>
            <Button component={Link} to="/album" variant="outlined" startIcon={<AutoStoriesIcon />}>
              Ver álbum
            </Button>
            <Button component={Link} to="/search" variant="outlined" startIcon={<SearchIcon />}>
              Buscar
            </Button>
          </Box>
        }
      />

      {statistics.error || investment.error ? (
        <ErrorState
          error={statistics.error ?? investment.error}
          onRetry={() => {
            void statistics.refetch();
            void investment.refetch();
          }}
        />
      ) : !statistics.data || !investment.data ? (
        <LoadingSpinner />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            mb: 3,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
          }}
        >
          <StatTile label="Cromos en tu colección" value={String(statistics.data.totalCards)} />
          <StatTile
            label="Inversión total"
            value={formatMoney(investment.data.totalInvestment, investment.data.currency)}
          />
          <StatTile
            label="Completitud media"
            value={formatPercentage(averageCompletion(statistics.data))}
            hint={`En ${statistics.data.collectionsByCompletion.length} colecciones`}
          />
        </Box>
      )}

      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        Últimos cromos añadidos
      </Typography>
      {recent.isLoading ? (
        <LoadingSpinner />
      ) : recent.error ? (
        <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
      ) : !recent.data || recent.data.cards.length === 0 ? (
        <EmptyState
          title="Tu colección está vacía"
          description="Añade tu primer cromo para empezar."
          action={
            <Button component={Link} to="/cards?new=1" variant="contained">
              Añadir cromo
            </Button>
          }
        />
      ) : (
        <CardGrid cards={recent.data.cards} onSelect={setSelectedCard} />
      )}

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
    </>
  );
}
