import { Box, Paper, Typography } from '@mui/material';
import type { InvestmentStatistics } from '@/types';
import { formatMoney } from '@/utils/format';

interface InvestmentSummaryProps {
  investment: InvestmentStatistics;
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography color={strong ? 'text.primary' : 'text.secondary'}>{label}</Typography>
      <Typography sx={{ fontWeight: strong ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Typography>
    </Box>
  );
}

export function InvestmentSummary({ investment }: InvestmentSummaryProps) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
        Inversión
      </Typography>
      <Box sx={{ display: 'grid', gap: 2 }}>
        {investment.byCurrency.length === 0 && (
          <Row label="Inversión total" value={formatMoney(0, investment.currency)} strong />
        )}
        {investment.byCurrency.map(({ currency, totalInvestment, breakdown }) => (
          <Box key={currency} sx={{ display: 'grid', gap: 0.5 }}>
            <Row
              label={
                investment.byCurrency.length > 1
                  ? `Inversión total en ${currency}`
                  : 'Inversión total'
              }
              value={formatMoney(totalInvestment, currency)}
              strong
            />
            <Row label="Compras" value={formatMoney(breakdown.directPurchases, currency)} />
            <Row label="Sobres" value={formatMoney(breakdown.packOpenings, currency)} />
          </Box>
        ))}
      </Box>
    </Paper>
  );
}
