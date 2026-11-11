import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import 'react-toastify/dist/ReactToastify.css';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { App } from '@/App';
import { connectSession } from '@/app/session';
import { setupStore } from '@/app/store';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastNotifications } from '@/components/ToastNotifications';
import { loadStoredAuth } from '@/features/auth/authSlice';
import { theme } from '@/theme';

const store = setupStore({ auth: loadStoredAuth() });
connectSession(store);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <Provider store={store}>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <App />
          </BrowserRouter>
          <ToastNotifications />
        </Provider>
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
);
