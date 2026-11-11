import { Box, Button, Pagination, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetWishlistQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import { WishlistFilters, type PriorityFilter } from './WishlistFilters';
import { WishlistGrid } from './WishlistGrid';

// Cada cromo visible consulta su precio: la paginación acota esas consultas.
const PAGE_SIZE = 24;

export default function WishlistPage() {
  const { data, error, isLoading, refetch } = useGetWishlistQuery();
  const [priority, setPriority] = useState<PriorityFilter>('all');
  const [page, setPage] = useState(1);

  const items = useMemo(
    () => (data?.items ?? []).filter((item) => priority === 'all' || item.priority === priority),
    [data, priority],
  );
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const visibleItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (isLoading) return <LoadingSpinner size="large" fullPage />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const hiddenCount = (data?.totalCount ?? 0) - (data?.items.length ?? 0);

  return (
    <>
      <PageHeader
        title="Lista de deseos"
        subtitle={data ? `${data.totalCount} cromos` : undefined}
        actions={
          <WishlistFilters
            value={priority}
            onChange={(value) => {
              setPriority(value);
              setPage(1);
            }}
          />
        }
      />

      {hiddenCount > 0 && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Se muestran los 500 cromos más recientes.
        </Typography>
      )}

      {items.length === 0 ? (
        <EmptyState
          title={
            priority === 'all'
              ? 'Tu lista de deseos está vacía'
              : 'No hay cromos con esta prioridad'
          }
          description={
            priority === 'all' ? 'Marca los cromos que te faltan desde el álbum.' : undefined
          }
          action={
            priority === 'all' ? (
              <Button component={Link} to="/album" variant="contained">
                Ir al álbum
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <WishlistGrid items={visibleItems} />
          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
              <Pagination
                color="primary"
                count={totalPages}
                page={page}
                onChange={(_event, value) => setPage(value)}
              />
            </Box>
          )}
        </>
      )}
    </>
  );
}
