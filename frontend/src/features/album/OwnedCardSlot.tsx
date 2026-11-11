import { Box, ButtonBase, Typography } from '@mui/material';
import { CardThumbnail } from '@/features/cards/CardThumbnail';
import type { AlbumSlot, Card } from '@/types';

interface OwnedCardSlotProps {
  slot: AlbumSlot & { card: Card };
  onSelect: (card: Card) => void;
}

export function OwnedCardSlot({ slot, onSelect }: OwnedCardSlotProps) {
  return (
    <ButtonBase
      className="album-slot owned"
      focusRipple
      aria-label={`Cromo ${slot.sequenceNumber}: ${slot.card.playerName}`}
      onClick={() => onSelect(slot.card)}
      sx={{
        display: 'block',
        position: 'relative',
        width: '100%',
        borderRadius: 1.5,
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(40, 30, 10, 0.35)',
        transition: 'transform 120ms ease, box-shadow 120ms ease',
        '&:hover': { transform: 'scale(1.02)', boxShadow: '0 4px 10px rgba(40, 30, 10, 0.3)' },
      }}
    >
      <CardThumbnail card={slot.card} />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          px: 1,
          py: 0.5,
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          color: '#FFFFFF',
          textAlign: 'left',
        }}
      >
        <Typography variant="caption" display="block" noWrap>
          {slot.sequenceNumber} · {slot.card.playerName}
        </Typography>
      </Box>
    </ButtonBase>
  );
}
