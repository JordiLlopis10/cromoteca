import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  Box,
  Button,
  LinearProgress,
  MenuItem,
  Paper,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useGetAlbumPageQuery, useGetCollectionsQuery } from '@/api/api';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { CardDetailModal } from '@/features/cards/CardDetailModal';
import { CardFormDialog } from '@/features/cards/CardFormDialog';
import { chartColors } from '@/theme';
import type { AlbumSlot, Card } from '@/types';
import { publisherStyle } from '@/utils/cardStyle';
import { formatPercentage } from '@/utils/format';
import { AlbumCoverArt } from './AlbumCoverArt';
import { AlbumSheet } from './AlbumSheet';
import { Pagination } from './Pagination';
import { WishlistSlotDialog } from './WishlistSlotDialog';

/** Req 5: 9 cromos por página. */
export const CARDS_PER_PAGE = 9;
const SWIPE_DISTANCE = 60;

function numberRange(page: number, lastPage: number, totalCards: number): string {
  const first = (page - 1) * CARDS_PER_PAGE + 1;
  const last = Math.min(lastPage * CARDS_PER_PAGE, totalCards);
  return first === last ? `N.º ${first}` : `N.º ${first}–${last}`;
}

export default function AlbumViewerPage() {
  const { collectionId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const theme = useTheme();
  // En escritorio el álbum se ve abierto, con dos páginas enfrentadas.
  const isSpread = useMediaQuery(theme.breakpoints.up('md'));
  const pagesShown = isSpread ? 2 : 1;

  const {
    data: collections,
    error: collectionsError,
    isLoading: loadingCollections,
    refetch: refetchCollections,
  } = useGetCollectionsQuery();
  const collection = collections?.find(({ id }) => id === collectionId);

  const totalPages = collection
    ? Math.max(1, Math.ceil(collection.totalCards / CARDS_PER_PAGE))
    : 1;
  const requested = Math.max(1, Math.floor(Number(searchParams.get('page'))) || 1);
  const page = Math.min(requested, totalPages);
  // La doble página empieza siempre en impar: 1-2, 3-4...
  const first = isSpread && page % 2 === 0 ? page - 1 : page;
  const second = isSpread && first + 1 <= totalPages ? first + 1 : null;

  const left = useGetAlbumPageQuery({ collectionId, page: first }, { skip: !collection });
  const right = useGetAlbumPageQuery(
    { collectionId, page: second ?? first },
    { skip: !collection || second === null },
  );

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AlbumSlot | null>(null);
  const dialogOpen = Boolean(selectedCard ?? editingCard ?? selectedSlot);

  // Una página fuera de rango (un enlace antiguo, o una colección que ha encogido) lleva a
  // la última que existe en lugar de mostrar un error.
  useEffect(() => {
    if (collection && requested !== page) {
      setSearchParams({ page: String(page) }, { replace: true });
    }
  }, [collection, requested, page, setSearchParams]);

  const canGoBack = first > 1;
  const canGoForward = (second ?? first) < totalPages;
  const goTo = (target: number) =>
    setSearchParams({ page: String(Math.min(Math.max(1, target), totalPages)) });
  const previous = () => canGoBack && goTo(first - pagesShown);
  const next = () => canGoForward && goTo(first + pagesShown);

  // Flechas del teclado para pasar página, salvo con un diálogo abierto o escribiendo.
  const navigation = useRef({ previous, next });
  navigation.current = { previous, next };
  useEffect(() => {
    if (dialogOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, [role="combobox"], [role="listbox"], [role="menu"]')) {
        return;
      }
      if (event.key === 'ArrowLeft') navigation.current.previous();
      if (event.key === 'ArrowRight') navigation.current.next();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialogOpen]);

  // Deslizar el dedo pasa página en el móvil.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) next();
    else previous();
  };

  // Al cambiar de página con el álbum fuera de la vista (botones de abajo en el móvil),
  // se vuelve a su parte superior.
  const albumTop = useRef<HTMLDivElement>(null);
  const shownPage = useRef(first);
  useEffect(() => {
    if (shownPage.current === first) return;
    shownPage.current = first;
    const top = albumTop.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) albumTop.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [first]);

  if (loadingCollections) return <LoadingSpinner size="large" fullPage />;
  if (collectionsError) {
    return <ErrorState error={collectionsError} onRetry={() => void refetchCollections()} />;
  }
  if (!collection) {
    return (
      <EmptyState
        title="Este álbum no existe"
        description="Puede que la colección se haya borrado o que el enlace esté mal."
        action={
          <Button component={Link} to="/album" variant="contained">
            Ver mis álbumes
          </Button>
        }
      />
    );
  }

  const info = left.data?.collectionInfo ?? collection;
  const binding = publisherStyle(info.publisher);
  const jumpOptions = Array.from({ length: Math.ceil(totalPages / pagesShown) }, (_, index) => {
    const start = index * pagesShown + 1;
    const end = Math.min(start + pagesShown - 1, totalPages);
    return {
      value: start,
      label: `${start === end ? `Página ${start}` : `Páginas ${start}–${end}`} · ${numberRange(start, end, info.totalCards)}`,
    };
  });

  return (
    <>
      <Button
        component={Link}
        to="/album"
        startIcon={<ArrowBackIcon />}
        color="inherit"
        sx={{ mb: 1, ml: -1 }}
      >
        Mis álbumes
      </Button>

      <Box
        component="header"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: { xs: 2, sm: 3 },
          mb: 3,
        }}
      >
        <Box
          sx={{
            width: { xs: 64, sm: 88 },
            flexShrink: 0,
            borderRadius: '4px 8px 8px 4px',
            overflow: 'hidden',
            boxShadow: '0 4px 10px rgba(30, 25, 10, 0.28)',
          }}
        >
          <AlbumCoverArt collection={info} />
        </Box>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Typography variant="h1" component="h1">
            {info.name}
          </Typography>
          <Typography color="text.secondary">
            {info.publisher} · {info.season}
          </Typography>
          <Box sx={{ maxWidth: 420, mt: 1 }}>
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
        </Box>
        {jumpOptions.length > 1 && (
          <TextField
            select
            size="small"
            label="Ir a"
            value={first}
            onChange={(event) => goTo(Number(event.target.value))}
            sx={{ width: { xs: '100%', sm: 250 } }}
          >
            {jumpOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Box>

      <Box
        ref={albumTop}
        sx={{
          // En escritorio, el álbum abierto cabe entero en la altura de la ventana.
          maxWidth: isSpread ? 'min(1180px, max(820px, calc((100vh - 160px) * 1.4)))' : 560,
          mx: 'auto',
          scrollMarginTop: 80,
        }}
      >
        {/* Las tapas del álbum asoman alrededor de las páginas. */}
        <Box
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          sx={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: isSpread ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
            p: { xs: 0.75, sm: 1.25 },
            borderRadius: '16px',
            background: binding.background,
            boxShadow: '0 14px 30px rgba(30, 25, 10, 0.28)',
            touchAction: 'pan-y',
          }}
        >
          <AlbumSheet
            pageNumber={first}
            side={isSpread ? 'left' : 'single'}
            publisher={info.publisher}
            data={left.data}
            error={left.error}
            isFetching={left.isFetching}
            onRetry={() => void left.refetch()}
            onCardClick={setSelectedCard}
            onEmptySlotClick={setSelectedSlot}
          />
          {isSpread &&
            (second ? (
              <AlbumSheet
                pageNumber={second}
                side="right"
                publisher={info.publisher}
                data={right.data}
                error={right.error}
                isFetching={right.isFetching}
                onRetry={() => void right.refetch()}
                onCardClick={setSelectedCard}
                onEmptySlotClick={setSelectedSlot}
              />
            ) : (
              <Paper
                elevation={0}
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: '2px 12px 12px 2px',
                  background:
                    'linear-gradient(90deg, rgba(80, 60, 20, 0.16) 0, rgba(80, 60, 20, 0) 44px), #F3ECDB',
                }}
              >
                <Typography color="text.secondary" sx={{ fontStyle: 'italic' }}>
                  Fin del álbum
                </Typography>
              </Paper>
            ))}
        </Box>

        <Box sx={{ mt: 2 }}>
          <Pagination
            currentPage={first}
            totalPages={totalPages}
            pagesShown={pagesShown}
            onPageChange={goTo}
          />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'center' }}>
          {isSpread
            ? 'Pasa página con las flechas ← → del teclado. '
            : 'Desliza el dedo para pasar página. '}
          Pulsa un hueco para marcar ese cromo como deseado o necesitado.
        </Typography>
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
          collection={info}
          onClose={() => setSelectedSlot(null)}
        />
      )}
    </>
  );
}
