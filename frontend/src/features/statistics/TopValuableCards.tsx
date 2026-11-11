import { Box, List, ListItem, Paper, Typography } from '@mui/material';
import { CardThumbnail } from '@/features/cards/CardThumbnail';
import type { CollectionStatistics } from '@/types';
import { formatMoney } from '@/utils/format';

interface TopValuableCardsProps {
  statistics: CollectionStatistics;
}

export function TopValuableCards({ statistics }: TopValuableCardsProps) {
  const { topValuableCards, marketDataMessage } = statistics;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h2" component="h2" sx={{ mb: 1 }}>
        Tus cromos más valiosos
      </Typography>
      {topValuableCards.length === 0 ? (
        <Typography color="text.secondary">{marketDataMessage}</Typography>
      ) : (
        <>
          <List disablePadding>
            {topValuableCards.map(({ card, currentMarketPrice }, index) => (
              <ListItem key={card.id} disableGutters divider sx={{ gap: 1.5 }}>
                <Typography color="text.secondary" sx={{ width: 16 }}>
                  {index + 1}
                </Typography>
                <Box sx={{ width: 44, flexShrink: 0, borderRadius: 1, overflow: 'hidden' }}>
                  <CardThumbnail card={card} />
                </Box>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" noWrap>
                    {card.playerName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" noWrap>
                    {card.collectionName}
                  </Typography>
                </Box>
                <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  {formatMoney(currentMarketPrice, card.currency)}
                </Typography>
              </ListItem>
            ))}
          </List>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Según la media de los últimos 30 días. El precio de un cromo se actualiza al abrir su
            ficha.
          </Typography>
        </>
      )}
    </Paper>
  );
}
