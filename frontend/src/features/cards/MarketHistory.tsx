import {
  Alert,
  Box,
  Button,
  Collapse,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { useGetPriceHistoryQuery } from '@/api/api';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { chartColors } from '@/theme';
import type { DailyPrices } from '@/types';
import { formatDate, formatMoney, formatShortDate, sourceLabels } from '@/utils/format';

interface MarketHistoryProps {
  cardId: string;
  /** Mientras se consultan los mercados el historial aún no está actualizado. */
  skip?: boolean;
}

interface ChartPoint extends DailyPrices {
  time: number;
}

function HistoryTooltip({
  active,
  payload,
  currency,
}: Partial<TooltipContentProps<number, string>> & { currency: string }) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !point) return null;

  return (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1 }}>
      <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
        {formatMoney(point.average, currency)}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block">
        Media del {formatShortDate(point.time)}
      </Typography>
      {point.prices.length > 1 && (
        <Typography variant="caption" color="text.secondary" display="block">
          {point.prices.length} precios: de {formatMoney(point.min, currency)} a{' '}
          {formatMoney(point.max, currency)}
        </Typography>
      )}
    </Paper>
  );
}

function HistoryTable({ history, currency }: { history: DailyPrices[]; currency: string }) {
  return (
    <TableContainer sx={{ maxHeight: 280 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>Día</TableCell>
            <TableCell align="right">Media</TableCell>
            <TableCell>Precios registrados</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {[...history].reverse().map((day) => (
            <TableRow key={day.date}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(day.date)}</TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatMoney(day.average, currency)}
              </TableCell>
              <TableCell>
                {day.prices
                  .map(
                    (price) =>
                      `${formatMoney(price.amount, price.currency)} (${sourceLabels[price.source]})`,
                  )
                  .join(', ')}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function MarketHistory({ cardId, skip = false }: MarketHistoryProps) {
  const { data, error, isLoading, refetch } = useGetPriceHistoryQuery(cardId, { skip });
  const [showTable, setShowTable] = useState(false);

  const points = useMemo<ChartPoint[]>(
    () => (data?.history ?? []).map((day) => ({ ...day, time: new Date(day.date).getTime() })),
    [data],
  );

  if (skip || isLoading) return <LoadingSpinner label="Cargando el historial de precios" />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data || data.notice === 'none') {
    return <Alert severity="info">{data?.message ?? 'No hay historial de precios'}</Alert>;
  }

  const currency = data.summary.currency ?? 'EUR';

  return (
    <Box component="figure" sx={{ m: 0 }}>
      {data.notice === 'limited' && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          {data.message}
        </Alert>
      )}
      <Box sx={{ width: '100%', height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={chartColors.grid} />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={formatShortDate}
              tick={{ fill: chartColors.axis, fontSize: 12 }}
              axisLine={{ stroke: chartColors.grid }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              width={56}
              domain={[0, 'auto']}
              tickFormatter={(value: number) => formatMoney(value, currency).replace(/,00/, '')}
              tick={{ fill: chartColors.axis, fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<HistoryTooltip currency={currency} />}
              cursor={{ stroke: chartColors.axis, strokeWidth: 1 }}
              isAnimationActive={false}
            />
            <Area
              dataKey="average"
              stroke="none"
              fill={chartColors.series}
              fillOpacity={0.1}
              isAnimationActive={false}
              tooltipType="none"
            />
            <Line
              dataKey="average"
              stroke={chartColors.series}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              dot={{ r: 4, fill: chartColors.series, stroke: chartColors.surface, strokeWidth: 2 }}
              activeDot={{ r: 5, stroke: chartColors.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      <Button size="small" onClick={() => setShowTable((visible) => !visible)} sx={{ mt: 0.5 }}>
        {showTable ? 'Ocultar la tabla de precios' : 'Ver la tabla de precios'}
      </Button>
      <Collapse in={showTable} unmountOnExit>
        <HistoryTable history={data.history} currency={currency} />
      </Collapse>
    </Box>
  );
}
