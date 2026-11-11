import { Box } from '@mui/material';
import type { AlbumSlot, Card } from '@/types';
import { EmptyCardSlot } from './EmptyCardSlot';
import { OwnedCardSlot } from './OwnedCardSlot';

interface AlbumGridProps {
  slots: AlbumSlot[];
  onCardClick: (card: Card) => void;
  onEmptySlotClick: (slot: AlbumSlot) => void;
}

const isOwned = (slot: AlbumSlot): slot is AlbumSlot & { card: Card } => Boolean(slot.card);

export function AlbumGrid({ slots, onCardClick, onEmptySlotClick }: AlbumGridProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: { xs: 1, sm: 2 },
      }}
    >
      {slots.map((slot) =>
        isOwned(slot) ? (
          <OwnedCardSlot key={slot.sequenceNumber} slot={slot} onSelect={onCardClick} />
        ) : (
          <EmptyCardSlot key={slot.sequenceNumber} slot={slot} onSelect={onEmptySlotClick} />
        ),
      )}
    </Box>
  );
}
