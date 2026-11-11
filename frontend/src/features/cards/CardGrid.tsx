import { Box, ButtonBase, Paper, Typography } from '@mui/material';
import type { Card } from '@/types';
import { acquisitionLabels } from '@/utils/format';
import { CardThumbnail } from './CardThumbnail';

interface CardGridProps {
  cards: Card[];
  onSelect: (card: Card) => void;
}

export function CardGrid({ cards, onSelect }: CardGridProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1.5, sm: 2 },
        // móvil 2, tableta 3, escritorio 4-6 columnas
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: 'repeat(3, minmax(0, 1fr))',
          md: 'repeat(4, minmax(0, 1fr))',
          lg: 'repeat(5, minmax(0, 1fr))',
          xl: 'repeat(6, minmax(0, 1fr))',
        },
      }}
    >
      {cards.map((card) => (
        <Paper
          key={card.id}
          className="card-item"
          variant="outlined"
          sx={{
            overflow: 'hidden',
            transition: 'transform 120ms ease, box-shadow 120ms ease',
            '&:hover': { transform: 'translateY(-2px)', boxShadow: 2 },
          }}
        >
          <ButtonBase
            onClick={() => onSelect(card)}
            sx={{ display: 'block', width: '100%', textAlign: 'left' }}
          >
            <CardThumbnail card={card} />
            <Box sx={{ p: 1.25 }}>
              <Typography className="player-name" variant="subtitle2" noWrap>
                {card.playerName}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {card.team} · <span className="season">{card.season}</span>
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" noWrap>
                {card.collectionName}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" noWrap>
                {acquisitionLabels[card.acquisitionSource]}
              </Typography>
            </Box>
          </ButtonBase>
        </Paper>
      ))}
    </Box>
  );
}
