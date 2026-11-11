import DownloadIcon from '@mui/icons-material/Download';
import { Alert, Button, Stack } from '@mui/material';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { client } from '@/api/client';
import { LoadingSpinner } from '@/components/LoadingSpinner';

const FALLBACK_FILENAME = 'collection_export.csv';
const EXPORT_TIMEOUT_MS = 5 * 60_000;

function filenameFrom(contentDisposition: unknown): string {
  const match = /filename="([^"]+)"/.exec(String(contentDisposition ?? ''));
  return match?.[1] ?? FALLBACK_FILENAME;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ExportButton() {
  const [isExporting, setIsExporting] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    setFailed(false);
    try {
      const response = await client.get<Blob>('/export/csv', {
        responseType: 'blob',
        timeout: EXPORT_TIMEOUT_MS,
      });
      downloadBlob(response.data, filenameFrom(response.headers['content-disposition']));
      toast.success('Exportación completada');
    } catch {
      setFailed(true);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Stack spacing={2} alignItems="flex-start">
      {failed && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void handleExport()}>
              Reintentar
            </Button>
          }
        >
          No se ha podido generar la exportación.
        </Alert>
      )}
      <Button
        variant="contained"
        size="large"
        startIcon={<DownloadIcon />}
        disabled={isExporting}
        onClick={() => void handleExport()}
      >
        {isExporting ? 'Generando…' : 'Exportar CSV'}
      </Button>
      {isExporting && <LoadingSpinner size="small" label="Generando la exportación" />}
    </Stack>
  );
}
