import { Alert, Paper, Stack, Typography } from '@mui/material';
import { useGetCollectionStatisticsQuery } from '@/api/api';
import { PageHeader } from '@/components/PageHeader';
import { ExportButton } from './ExportButton';

const LARGE_EXPORT_THRESHOLD = 10_000;

export default function ExportPage() {
  const { data } = useGetCollectionStatisticsQuery();
  const totalCards = data?.totalCards ?? 0;

  return (
    <>
      <PageHeader title="Exportar colección" />
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 640 }}>
        <Stack spacing={2}>
          <Typography>
            Descarga todos tus cromos en un archivo CSV, para guardar una copia o analizarlos con
            otra herramienta.
          </Typography>
          <Typography color="text.secondary">
            Incluye jugador, equipo, temporada, colección, fuente de adquisición, precio y moneda.
          </Typography>
          {data && (
            <Typography sx={{ fontWeight: 600 }}>
              {totalCards === 1 ? '1 cromo' : `${totalCards} cromos`} en tu colección
            </Typography>
          )}
          {totalCards > LARGE_EXPORT_THRESHOLD && (
            <Alert severity="warning">
              Tu colección supera los 10.000 cromos: la exportación puede tardar más de 10 segundos.
            </Alert>
          )}
          <ExportButton />
        </Stack>
      </Paper>
    </>
  );
}
