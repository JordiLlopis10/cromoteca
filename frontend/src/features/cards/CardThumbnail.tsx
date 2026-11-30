import { Box } from '@mui/material';
import type { Card } from '@/types';
import { CardFace } from './CardFace';

interface CardThumbnailProps {
  card: Pick<Card, 'thumbnailUrl' | 'playerName' | 'team' | 'sequenceNumber'>;
}

/**
 * Miniatura cuadrada de 300x300 (Req 10.5). Si el cromo no tiene foto propia se muestra
 * la foto de referencia del jugador con los colores de su equipo.
 */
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
    <CardFace
      playerName={card.playerName}
      team={card.team}
      sequenceNumber={card.sequenceNumber}
      shape="square"
    />
  );
}
