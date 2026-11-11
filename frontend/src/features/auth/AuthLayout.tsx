import { Box, Paper, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

interface AuthLayoutProps {
  title: string;
  children: ReactNode;
}

// Ranuras decorativas del panel: una página de álbum a medio completar.
const SLOTS = [true, false, true, true, true, false, false, true, true];

export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' },
      }}
    >
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 4,
          p: 8,
          backgroundColor: 'primary.dark',
          color: '#FFFFFF',
        }}
      >
        <Logo light />
        <Typography variant="h1" component="p" sx={{ fontSize: '3.25rem', maxWidth: 460 }}>
          Tu colección de cromos, siempre completa y a mano.
        </Typography>
        <Box
          aria-hidden
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 84px)',
            gap: 1.5,
          }}
        >
          {SLOTS.map((filled, index) => (
            <Box
              key={index}
              sx={{
                height: 112,
                borderRadius: 1.5,
                ...(filled
                  ? { background: 'linear-gradient(145deg, #F7F1E3 0%, #E0A100 160%)' }
                  : { border: '2px dashed rgba(255, 255, 255, 0.3)' }),
              }}
            />
          ))}
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4 },
        }}
      >
        <Paper variant="outlined" sx={{ width: '100%', maxWidth: 420, p: { xs: 3, sm: 4 } }}>
          <Box sx={{ display: { xs: 'block', md: 'none' }, mb: 2 }}>
            <Logo />
          </Box>
          <Typography variant="h2" component="h1" sx={{ mb: 3 }}>
            {title}
          </Typography>
          {children}
        </Paper>
      </Box>
    </Box>
  );
}
