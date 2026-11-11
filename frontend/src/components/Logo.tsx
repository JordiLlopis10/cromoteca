import { Box, Typography } from '@mui/material';

interface LogoProps {
  /** Texto claro para fondos oscuros. */
  light?: boolean;
}

export function Logo({ light = false }: LogoProps) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <Box component="svg" viewBox="0 0 32 32" sx={{ width: 30, height: 30 }} aria-hidden>
        <path
          d="M10 4h10l6 6v17a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"
          fill={light ? '#F7F1E3' : '#0F5B45'}
        />
        <path d="M20 4l6 6h-5a1 1 0 0 1-1-1V4z" fill="#E0A100" />
        <circle cx="17" cy="18" r="5" fill={light ? '#0F5B45' : '#F7F1E3'} />
      </Box>
      <Typography
        component="span"
        sx={{
          fontFamily: '"Barlow Condensed", sans-serif',
          fontWeight: 700,
          fontSize: '1.5rem',
          letterSpacing: '0.01em',
          color: light ? '#FFFFFF' : 'text.primary',
        }}
      >
        Cromoteca
      </Typography>
    </Box>
  );
}
