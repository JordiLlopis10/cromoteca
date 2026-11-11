import { Box, Typography } from '@mui/material';
import type { Card } from '@/types';

interface CardThumbnailProps {
  card: Pick<Card, 'thumbnailUrl' | 'playerName' | 'sequenceNumber'>;
}

/** Miniatura cuadrada de 300x300 (Req 10.5), o una lámina neutra si no hay imagen. */
export function CardThumbnail({ card }: CardThumbnailProps) {
  if (card.thumbnailUrl) {
    return (
      <Box
        component="img"
        src={card.thumbnailUrl}
        alt={`Cromo de ${card.playerName}`}
        loading="lazy"
        sx={{ display: 'block', width: '100%', aspectRatio: '1', objectFit: 'cover' }}
      />
    );
  }
  return (
    <Box
      role="img"
      aria-label={`${card.playerName}, sin imagen`}
      sx={{
        width: '100%',
        aspectRatio: '1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'background.default',
      }}
    >
      <Typography variant="h1" component="span" color="text.disabled">
        {card.sequenceNumber ?? card.playerName.charAt(0)}
      </Typography>
    </Box>
  );
}
