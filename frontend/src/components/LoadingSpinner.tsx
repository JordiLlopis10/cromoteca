import { Box, CircularProgress } from '@mui/material';

const SIZES = { small: 20, medium: 36, large: 52 };

interface LoadingSpinnerProps {
  size?: keyof typeof SIZES;
  fullPage?: boolean;
  label?: string;
}

export function LoadingSpinner({
  size = 'medium',
  fullPage = false,
  label = 'Cargando',
}: LoadingSpinnerProps) {
  return (
    <Box
      role="status"
      aria-label={label}
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        py: size === 'small' ? 0 : 4,
        minHeight: fullPage ? '60vh' : undefined,
        // Aparece a los 80 ms: las cargas instantáneas no parpadean y las lentas
        // muestran indicador antes de los 100 ms (Req 9.3).
        animation: 'spinner-in 120ms 80ms both',
        '@keyframes spinner-in': { from: { opacity: 0 }, to: { opacity: 1 } },
      }}
    >
      <CircularProgress size={SIZES[size]} />
    </Box>
  );
}
