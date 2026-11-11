import { Box, ListItemButton, Typography } from '@mui/material';
import type { Card } from '@/types';
import { acquisitionLabels, cardCost, formatMoney } from '@/utils/format';
import { CardThumbnail } from './CardThumbnail';

interface CardListItemProps {
  card: Card;
  onSelect: (card: Card) => void;
}

export function CardListItem({ card, onSelect }: CardListItemProps) {
  return (
    <ListItemButton
      className="card-item"
      divider
      onClick={() => onSelect(card)}
      sx={{ gap: 2, py: 1 }}
    >
      <Box sx={{ width: 56, flexShrink: 0, borderRadius: 1, overflow: 'hidden' }}>
        <CardThumbnail card={card} />
      </Box>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography className="player-name" variant="subtitle2" noWrap>
          {card.playerName}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {card.team} · {card.collectionName} · <span className="season">{card.season}</span>
        </Typography>
      </Box>
      <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatMoney(cardCost(card), card.currency)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {acquisitionLabels[card.acquisitionSource]}
        </Typography>
      </Box>
    </ListItemButton>
  );
}
