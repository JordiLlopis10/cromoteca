import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Box, IconButton, Paper, Skeleton, Tooltip, Typography } from '@mui/material';
import { toast } from 'react-toastify';
import { useGetWishlistPriceQuery, useRemoveFromWishlistMutation } from '@/api/api';
import { errorMessage } from '@/api/errors';
import type { WishlistItem } from '@/types';
import { formatMoney, statusLabels } from '@/utils/format';
import { PrioritySelector } from './PrioritySelector';

const UNAVAILABLE_MESSAGE = 'Precio no disponible para este cromo';

function MarketPrice({ item }: { item: WishlistItem }) {
  const { data, isLoading, error } = useGetWishlistPriceQuery(item.id, {
    skip: Boolean(item.marketPrice),
  });

  if (isLoading) {
    return <Skeleton width={120} aria-label="Consultando el precio" />;
  }

  const prices = item.marketPrice ?? data?.prices;
  if (error || !prices) {
    return (
      <Typography variant="body2" color="text.secondary">
        {UNAVAILABLE_MESSAGE}
      </Typography>
    );
  }

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {formatMoney(prices.last30Days.average, prices.currency)}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {prices.isSimulated ? 'Precio simulado' : 'Precio medio de mercado'}
      </Typography>
    </Box>
  );
}

function WishlistCard({ item }: { item: WishlistItem }) {
  const [removeItem, { isLoading }] = useRemoveFromWishlistMutation();

  const handleRemove = async () => {
    const result = await removeItem(item.id);
    if ('error' in result) {
      toast.error(errorMessage(result.error));
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1.5, alignContent: 'start' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="h3" component="h2" noWrap>
            N.º {item.sequenceNumber}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {item.collectionName} {item.season}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {statusLabels[item.status]}
          </Typography>
        </Box>
        <Tooltip title="Quitar de la lista">
          <span>
            <IconButton
              aria-label={`Quitar el cromo ${item.sequenceNumber} de la lista`}
              disabled={isLoading}
              onClick={() => void handleRemove()}
              edge="end"
            >
              <DeleteOutlineIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      <MarketPrice item={item} />
      <PrioritySelector item={item} />
    </Paper>
  );
}

interface WishlistGridProps {
  items: WishlistItem[];
}

export function WishlistGrid({ items }: WishlistGridProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: {
          xs: 'repeat(1, minmax(0, 1fr))',
          sm: 'repeat(2, minmax(0, 1fr))',
          md: 'repeat(3, minmax(0, 1fr))',
          lg: 'repeat(4, minmax(0, 1fr))',
        },
      }}
    >
      {items.map((item) => (
        <WishlistCard key={item.id} item={item} />
      ))}
    </Box>
  );
}
