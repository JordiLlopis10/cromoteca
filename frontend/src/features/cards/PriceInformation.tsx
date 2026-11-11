import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Alert,
  Box,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useGetPricesQuery } from '@/api/api';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { StatTile } from '@/components/StatTile';
import type { PriceData } from '@/types';
import { formatDate, formatMoney, sourceLabels } from '@/utils/format';

interface PriceInformationProps {
  cardId: string;
}

function PriceRows({ prices }: { prices: PriceData[] }) {
  return (
    <TableContainer sx={{ maxHeight: 280 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>Fuente</TableCell>
            <TableCell>Fecha</TableCell>
            <TableCell align="right">Precio</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {prices.map((price, index) => (
            <TableRow key={`${price.timestamp}-${index}`}>
              <TableCell>
                {price.url ? (
                  <Link href={price.url} target="_blank" rel="noreferrer">
                    {sourceLabels[price.source]}{' '}
                    <OpenInNewIcon sx={{ fontSize: 13, verticalAlign: 'middle' }} />
                  </Link>
                ) : (
                  sourceLabels[price.source]
                )}
              </TableCell>
              <TableCell>{formatDate(price.timestamp)}</TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatMoney(price.amount, price.currency)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function PriceInformation({ cardId }: PriceInformationProps) {
  const { data, error, isLoading, refetch } = useGetPricesQuery(cardId);

  if (isLoading) return <LoadingSpinner label="Consultando los mercados" />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data?.prices) {
    return <Alert severity="info">{data?.message ?? 'No hay datos de mercado'}</Alert>;
  }

  const { prices, isStale, message } = data;
  const { last30Days, currency, currentListings, sales90Days } = prices;

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {prices.isSimulated && (
        <Alert severity="info">
          Precios simulados: no hay ningún mercado real configurado en este entorno.
        </Alert>
      )}
      {isStale && <Alert severity="warning">{message}</Alert>}

      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))' },
        }}
      >
        <StatTile label="Media 30 días" value={formatMoney(last30Days.average, currency)} />
        <StatTile label="Mínimo" value={formatMoney(last30Days.min, currency)} />
        <StatTile label="Máximo" value={formatMoney(last30Days.max, currency)} />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        <Box>
          <Typography variant="h3" component="h3" gutterBottom>
            Anuncios actuales
          </Typography>
          {currentListings.length > 0 ? (
            <PriceRows prices={currentListings} />
          ) : (
            <Typography color="text.secondary">No hay anuncios activos.</Typography>
          )}
        </Box>
        <Box>
          <Typography variant="h3" component="h3" gutterBottom>
            Ventas en 90 días
          </Typography>
          {sales90Days.length > 0 ? (
            <PriceRows prices={sales90Days} />
          ) : (
            <Typography color="text.secondary">
              No hay ventas registradas en los últimos 90 días.
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}
