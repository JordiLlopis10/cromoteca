import { Box, ButtonBase, Typography } from '@mui/material';
import { CardFace } from '@/features/cards/CardFace';
import type { AlbumSlot, Card } from '@/types';

interface OwnedCardSlotProps {
  slot: AlbumSlot & { card: Card };
  publisher?: string;
  onSelect: (card: Card) => void;
}

export function OwnedCardSlot({ slot, publisher, onSelect }: OwnedCardSlotProps) {
  const { card } = slot;
  // La miniatura cuadrada solo se usa si el cromo es anterior a la vista vertical.
  const ownPhoto = card.previewUrl ?? card.thumbnailUrl;

  return (
    <ButtonBase
      className="album-slot owned"
      focusRipple
      aria-label={`Cromo ${slot.sequenceNumber}: ${card.playerName}`}
      onClick={() => onSelect(card)}
      sx={{
        display: 'block',
        position: 'relative',
        width: '100%',
        borderRadius: 1.5,
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(40, 30, 10, 0.3), 0 3px 8px rgba(40, 30, 10, 0.18)',
        transition: 'transform 140ms ease, box-shadow 140ms ease',
        '&:hover': {
          transform: 'translateY(-2px) rotate(-0.6deg)',
          boxShadow: '0 6px 16px rgba(40, 30, 10, 0.32)',
        },
        '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'secondary.main' },
      }}
    >
      <CardFace
        playerName={card.playerName}
        team={card.team}
        sequenceNumber={slot.sequenceNumber}
        publisher={publisher}
        imageUrl={ownPhoto}
      />
      {ownPhoto && (
        // La foto propia no siempre deja leer el nombre: se rotula debajo.
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            px: 1,
            py: 0.5,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            color: '#FFFFFF',
            textAlign: 'left',
          }}
        >
          <Typography variant="caption" display="block" noWrap>
            {slot.sequenceNumber} · {card.playerName}
          </Typography>
        </Box>
      )}
    </ButtonBase>
  );
}
