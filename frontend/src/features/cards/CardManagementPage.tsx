import AddIcon from '@mui/icons-material/Add';
import GridViewIcon from '@mui/icons-material/GridView';
import ViewListIcon from '@mui/icons-material/ViewList';
import {
  Box,
  Button,
  List,
  MenuItem,
  Pagination,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGetCardsQuery, useGetCollectionsQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { Card, GroupingCategory } from '@/types';
import { CardDetailModal } from './CardDetailModal';
import { CardFormDialog } from './CardFormDialog';
import { CardGrid } from './CardGrid';
import { CardListItem } from './CardListItem';
import { GroupedCards } from './GroupedCards';

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 300;

type ViewMode = 'grid' | 'list';
type Grouping = GroupingCategory | 'none';

const GROUPINGS: Array<{ value: Grouping; label: string }> = [
  { value: 'none', label: 'Sin agrupar' },
  { value: 'season', label: 'Temporada' },
  { value: 'collection', label: 'Colección' },
  { value: 'player', label: 'Jugador' },
  { value: 'team', label: 'Equipo' },
];

const emptyFilters = { collectionId: '', season: '', player: '', team: '' };

export default function CardManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<ViewMode>('grid');
  const [grouping, setGrouping] = useState<Grouping>('none');
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);

  const isCreating = searchParams.get('new') === '1';
  const openCreate = () => setSearchParams({ new: '1' });
  const closeCreate = () => setSearchParams({});

  const debouncedPlayer = useDebouncedValue(filters.player, SEARCH_DEBOUNCE_MS);
  const debouncedTeam = useDebouncedValue(filters.team, SEARCH_DEBOUNCE_MS);

  const { data: collections = [] } = useGetCollectionsQuery();
  const seasons = useMemo(
    () => [...new Set(collections.map(({ season }) => season))].sort((a, b) => b - a),
    [collections],
  );

  const { data, error, isLoading, isFetching, refetch } = useGetCardsQuery(
    {
      page,
      limit: PAGE_SIZE,
      collectionId: filters.collectionId || undefined,
      season: filters.season ? Number(filters.season) : undefined,
      player: debouncedPlayer || undefined,
      team: debouncedTeam || undefined,
    },
    { skip: grouping !== 'none' },
  );

  const updateFilter = (name: keyof typeof emptyFilters, value: string) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        title="Mis cromos"
        subtitle={data && grouping === 'none' ? `${data.pagination.totalCount} cromos` : undefined}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
            Añadir cromo
          </Button>
        }
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            alignItems: 'center',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(3, minmax(0, 1fr))',
              md: '1.4fr 0.8fr 1fr 1fr 1fr auto',
            },
          }}
        >
          <TextField
            select
            size="small"
            label="Colección"
            value={filters.collectionId}
            disabled={grouping !== 'none'}
            onChange={(event) => updateFilter('collectionId', event.target.value)}
          >
            <MenuItem value="">Todas</MenuItem>
            {collections.map((collection) => (
              <MenuItem key={collection.id} value={collection.id}>
                {collection.name} ({collection.season})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Temporada"
            value={filters.season}
            disabled={grouping !== 'none'}
            onChange={(event) => updateFilter('season', event.target.value)}
          >
            <MenuItem value="">Todas</MenuItem>
            {seasons.map((season) => (
              <MenuItem key={season} value={String(season)}>
                {season}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Jugador"
            value={filters.player}
            disabled={grouping !== 'none'}
            onChange={(event) => updateFilter('player', event.target.value)}
          />
          <TextField
            size="small"
            label="Equipo"
            value={filters.team}
            disabled={grouping !== 'none'}
            onChange={(event) => updateFilter('team', event.target.value)}
          />
          <TextField
            select
            size="small"
            label="Agrupar por"
            value={grouping}
            onChange={(event) => setGrouping(event.target.value as Grouping)}
          >
            {GROUPINGS.map(({ value, label }) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            aria-label="Modo de vista"
            disabled={grouping !== 'none'}
            onChange={(_event, value: ViewMode | null) => {
              if (value) setView(value);
            }}
          >
            <ToggleButton value="grid" aria-label="Cuadrícula">
              <GridViewIcon fontSize="small" />
            </ToggleButton>
            <ToggleButton value="list" aria-label="Lista">
              <ViewListIcon fontSize="small" />
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Paper>

      {grouping !== 'none' ? (
        <GroupedCards category={grouping} onSelect={setSelectedCard} />
      ) : isLoading ? (
        <LoadingSpinner />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data || data.cards.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'Ningún cromo coincide con los filtros' : 'Aún no tienes cromos'}
          description={hasFilters ? undefined : 'Añade tu primer cromo para empezar la colección.'}
          action={
            hasFilters ? (
              <Button
                onClick={() => {
                  setFilters(emptyFilters);
                  setPage(1);
                }}
              >
                Quitar filtros
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Box sx={{ opacity: isFetching ? 0.6 : 1, transition: 'opacity 120ms ease' }}>
          {view === 'grid' ? (
            <CardGrid cards={data.cards} onSelect={setSelectedCard} />
          ) : (
            <Paper variant="outlined">
              <List disablePadding>
                {data.cards.map((card) => (
                  <CardListItem key={card.id} card={card} onSelect={setSelectedCard} />
                ))}
              </List>
            </Paper>
          )}
          {data.pagination.totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mt: 3 }}>
              <Pagination
                color="primary"
                count={data.pagination.totalPages}
                page={data.pagination.currentPage}
                onChange={(_event, value) => setPage(value)}
              />
              <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>
                Página {data.pagination.currentPage} de {data.pagination.totalPages}
              </Typography>
            </Box>
          )}
        </Box>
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
      {isCreating && <CardFormDialog open onClose={closeCreate} />}
      {editingCard && (
        <CardFormDialog open card={editingCard} onClose={() => setEditingCard(null)} />
      )}
    </>
  );
}
