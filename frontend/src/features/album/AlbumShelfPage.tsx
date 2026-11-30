import AddIcon from '@mui/icons-material/Add';
import { Box, Button, Typography } from '@mui/material';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useGetCollectionsQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import type { CollectionSummary } from '@/types';
import { AlbumCover } from './AlbumCover';

function Shelf({ title, collections }: { title: string; collections: CollectionSummary[] }) {
  return (
    <Box component="section" aria-label={title} sx={{ mb: 5 }}>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2, sm: 3 },
          rowGap: { xs: 3, sm: 4 },
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))',
          },
        }}
      >
        {collections.map((collection) => (
          <AlbumCover key={collection.id} collection={collection} />
        ))}
      </Box>
    </Box>
  );
}

/** Estantería con todos los álbumes: primero los que el usuario ha empezado. */
export default function AlbumShelfPage() {
  const [searchParams] = useSearchParams();
  const { data: collections, error, isLoading, refetch } = useGetCollectionsQuery();

  // Enlaces antiguos: /album?collection=<id>&page=<n>
  const legacyCollection = searchParams.get('collection');
  if (legacyCollection) {
    const page = searchParams.get('page');
    return (
      <Navigate
        replace
        to={`/album/${legacyCollection}${page ? `?page=${encodeURIComponent(page)}` : ''}`}
      />
    );
  }

  if (isLoading) return <LoadingSpinner size="large" fullPage />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const started = (collections ?? [])
    .filter((collection) => collection.ownedCards > 0)
    .sort((a, b) => b.completionPercentage - a.completionPercentage);
  const others = (collections ?? []).filter((collection) => collection.ownedCards === 0);

  return (
    <>
      <PageHeader
        title="Mis álbumes"
        subtitle="Elige un álbum para abrirlo. Desde el menú de cada tapa puedes poner la foto de tu álbum."
        actions={
          <Button component={Link} to="/cards?new=1" variant="contained" startIcon={<AddIcon />}>
            Añadir cromo
          </Button>
        }
      />

      {started.length === 0 && others.length === 0 ? (
        <EmptyState
          title="Aún no hay colecciones"
          description="Añade tu primer cromo y su álbum aparecerá aquí."
        />
      ) : (
        <>
          {started.length > 0 ? (
            <Shelf title="Tus álbumes" collections={started} />
          ) : (
            <Box sx={{ mb: 4 }}>
              <EmptyState
                title="Todavía no has empezado ningún álbum"
                description="Añade un cromo de cualquier colección y su álbum pasará a esta estantería."
              />
            </Box>
          )}
          {others.length > 0 && <Shelf title="Otros álbumes del catálogo" collections={others} />}
        </>
      )}
    </>
  );
}
