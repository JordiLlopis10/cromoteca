import { Box, Container } from '@mui/material';
import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useGetSessionQuery } from '@/api/api';
import { PendingCardsBanner } from '@/features/cards/PendingCardsBanner';
import { LoadingSpinner } from './LoadingSpinner';
import { Navbar } from './Navbar';

export function AppLayout() {
  // Comprueba al abrir la aplicación que la sesión guardada sigue siendo válida.
  useGetSessionQuery();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <Container component="main" maxWidth="xl" sx={{ flexGrow: 1, py: { xs: 2, sm: 3 } }}>
        <PendingCardsBanner />
        <Suspense fallback={<LoadingSpinner size="large" fullPage />}>
          <Outlet />
        </Suspense>
      </Container>
    </Box>
  );
}
