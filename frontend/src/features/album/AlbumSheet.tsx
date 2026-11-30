import { Box, Paper, Typography } from '@mui/material';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import type { AlbumPage, AlbumSlot, Card } from '@/types';
import { AlbumGrid } from './AlbumGrid';

export type SheetSide = 'left' | 'right' | 'single';

interface AlbumSheetProps {
  pageNumber: number;
  side: SheetSide;
  publisher?: string;
  data?: AlbumPage;
  error?: unknown;
  isFetching?: boolean;
  onRetry: () => void;
  onCardClick: (card: Card) => void;
  onEmptySlotClick: (slot: AlbumSlot) => void;
}

const PAPER = '#FAF4E6';
const PAPER_EDGE = '#EFE6D0';

/** Sombra del lomo: el papel se oscurece hacia el centro del álbum abierto. */
const spineShadow: Record<SheetSide, string> = {
  left: `linear-gradient(270deg, rgba(80, 60, 20, 0.16) 0, rgba(80, 60, 20, 0) 44px), ${PAPER}`,
  right: `linear-gradient(90deg, rgba(80, 60, 20, 0.16) 0, rgba(80, 60, 20, 0) 44px), ${PAPER}`,
  single: `linear-gradient(90deg, ${PAPER_EDGE} 0, ${PAPER} 24px)`,
};

const radius: Record<SheetSide, string> = {
  left: '12px 2px 2px 12px',
  right: '2px 12px 12px 2px',
  single: '12px',
};

function slotRange(slots: AlbumSlot[]): string {
  const first = slots[0]?.sequenceNumber;
  const last = slots[slots.length - 1]?.sequenceNumber;
  if (first === undefined || last === undefined) return '';
  return first === last ? `N.º ${first}` : `N.º ${first}–${last}`;
}

export function AlbumSheet({
  pageNumber,
  side,
  publisher,
  data,
  error,
  isFetching = false,
  onRetry,
  onCardClick,
  onEmptySlotClick,
}: AlbumSheetProps) {
  return (
    <Paper
      className="album-page"
      component="section"
      aria-label={`Página ${pageNumber}`}
      elevation={0}
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        p: { xs: 1.5, sm: 2.5 },
        pb: { xs: 1, sm: 1.5 },
        borderRadius: radius[side],
        background: spineShadow[side],
        boxShadow: 'inset 0 0 0 1px #E3DBC9, 0 2px 8px rgba(70, 55, 20, 0.16)',
        opacity: isFetching ? 0.75 : 1,
        transition: 'opacity 120ms ease',
        minWidth: 0,
      }}
    >
      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !data ? (
        <Box sx={{ minHeight: 320, display: 'grid', placeItems: 'center' }}>
          <LoadingSpinner size="large" />
        </Box>
      ) : (
        <AlbumGrid
          slots={data.slots}
          publisher={publisher}
          onCardClick={onCardClick}
          onEmptySlotClick={onEmptySlotClick}
        />
      )}
      {/* El número de página va en la esquina exterior, como en un álbum impreso. */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          flexDirection: side === 'right' ? 'row-reverse' : 'row',
          gap: 1,
          color: '#6E6145',
        }}
      >
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          {pageNumber}
        </Typography>
        {data && <Typography variant="caption">{slotRange(data.slots)}</Typography>}
      </Box>
    </Paper>
  );
}
