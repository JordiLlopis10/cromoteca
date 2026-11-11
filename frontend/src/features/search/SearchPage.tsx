import TuneIcon from '@mui/icons-material/Tune';
import { Box, Button, Drawer, Paper, useMediaQuery, useTheme } from '@mui/material';
import { useMemo, useState } from 'react';
import { useSearchCardsQuery } from '@/api/api';
import { PageHeader } from '@/components/PageHeader';
import { CardDetailModal } from '@/features/cards/CardDetailModal';
import { CardFormDialog } from '@/features/cards/CardFormDialog';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { AcquisitionSource, Card, SearchFiltersValue } from '@/types';
import { emptySearchForm, isTooShort, SearchFilters, type SearchFormValues } from './SearchFilters';
import { SearchResults } from './SearchResults';

const DEBOUNCE_MS = 300;

function toFilters(form: SearchFormValues): SearchFiltersValue {
  return {
    ...(form.playerName.trim() ? { playerName: form.playerName.trim() } : {}),
    ...(form.team.trim() ? { team: form.team.trim() } : {}),
    ...(form.season ? { season: Number(form.season) } : {}),
    ...(form.collectionName ? { collectionName: form.collectionName } : {}),
    ...(form.acquisitionSource
      ? { acquisitionSource: form.acquisitionSource as AcquisitionSource }
      : {}),
  };
}

export default function SearchPage() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [form, setForm] = useState(emptySearchForm);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);

  const debouncedForm = useDebouncedValue(form, DEBOUNCE_MS);
  const filters = useMemo(() => toFilters(debouncedForm), [debouncedForm]);
  const hasShortText = isTooShort(debouncedForm.playerName) || isTooShort(debouncedForm.team);

  const { data, error, isLoading, isFetching, refetch } = useSearchCardsQuery(filters, {
    skip: hasShortText,
  });

  const filtersPanel = <SearchFilters value={form} onChange={setForm} />;

  return (
    <>
      <PageHeader
        title="Buscar cromos"
        actions={
          !isDesktop && (
            <Button
              variant="outlined"
              startIcon={<TuneIcon />}
              onClick={() => setFiltersOpen(true)}
            >
              Filtros
            </Button>
          )
        }
      />

      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '280px minmax(0, 1fr)' },
          alignItems: 'start',
        }}
      >
        {isDesktop ? (
          <Paper variant="outlined" sx={{ p: 2 }}>
            {filtersPanel}
          </Paper>
        ) : (
          <Drawer anchor="right" open={filtersOpen} onClose={() => setFiltersOpen(false)}>
            <Box sx={{ width: 300, maxWidth: '100vw', p: 2 }}>{filtersPanel}</Box>
          </Drawer>
        )}

        <SearchResults
          result={data}
          error={error}
          isLoading={isLoading}
          isFetching={isFetching}
          onRetry={() => void refetch()}
          onSelect={setSelectedCard}
        />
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
    </>
  );
}
