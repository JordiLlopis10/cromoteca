import { Alert, Box } from '@mui/material';
import { useGetCollectionStatisticsQuery, useGetInvestmentStatisticsQuery } from '@/api/api';
import { ErrorState } from '@/components/ErrorState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { PageHeader } from '@/components/PageHeader';
import { StatTile } from '@/components/StatTile';
import { formatMoney } from '@/utils/format';
import { CollectionOverview } from './CollectionOverview';
import { InvestmentSummary } from './InvestmentSummary';
import { TopValuableCards } from './TopValuableCards';

function formatRoi(roi: number): string {
  const formatted = new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
    signDisplay: 'always',
  }).format(roi);
  return `${formatted} %`;
}

export default function StatisticsPage() {
  const collection = useGetCollectionStatisticsQuery();
  const investment = useGetInvestmentStatisticsQuery();

  if (collection.isLoading || investment.isLoading) {
    return <LoadingSpinner size="large" fullPage />;
  }
  if (collection.error || investment.error) {
    return (
      <ErrorState
        error={collection.error ?? investment.error}
        onRetry={() => {
          void collection.refetch();
          void investment.refetch();
        }}
      />
    );
  }
  if (!collection.data || !investment.data) return null;

  const stats = collection.data;
  const money = investment.data;

  return (
    <>
      <PageHeader title="Estadísticas" />
      {stats.message && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {stats.message}
        </Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          mb: 2,
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))',
          },
        }}
      >
        <StatTile label="Cromos totales" value={String(stats.totalCards)} />
        <StatTile label="Comprados" value={String(stats.cardsByAcquisition.purchased)} />
        <StatTile label="De sobres" value={String(stats.cardsByAcquisition.packOpening)} />
        <StatTile
          label="Valor estimado"
          value={
            money.pricedCards === 0
              ? 'Sin datos'
              : formatMoney(money.estimatedValue, money.currency)
          }
          hint={
            money.pricedCards === 1
              ? 'De 1 cromo con precio'
              : `De ${money.pricedCards} cromos con precio`
          }
        />
        <StatTile
          label="Rentabilidad"
          value={money.roi === null ? 'Sin datos' : formatRoi(money.roi)}
          hint="Sobre los cromos con precio"
        />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 3fr) minmax(0, 2fr)' },
          alignItems: 'start',
        }}
      >
        <CollectionOverview statistics={stats} />
        <Box sx={{ display: 'grid', gap: 2 }}>
          <InvestmentSummary investment={money} />
          <TopValuableCards statistics={stats} />
        </Box>
      </Box>
    </>
  );
}
