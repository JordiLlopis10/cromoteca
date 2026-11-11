import { Box, Button, Typography } from '@mui/material';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Error no controlado en la interfaz', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <Box role="alert" sx={{ textAlign: 'center', py: 10, px: 3 }}>
        <Typography variant="h1" component="h1" gutterBottom>
          Algo ha ido mal
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Ha ocurrido un error inesperado. Tus datos están a salvo.
        </Typography>
        <Button variant="contained" onClick={() => window.location.reload()}>
          Recargar la aplicación
        </Button>
      </Box>
    );
  }
}
