import { toast } from 'react-toastify';
import { api } from '@/api/api';
import { configureClient } from '@/api/client';
import { clearCredentials, persistAuth } from '@/features/auth/authSlice';
import type { AppStore } from './store';

/** Conecta la store con el cliente HTTP y persiste la sesión entre recargas. */
export function connectSession(store: AppStore): void {
  configureClient({
    getToken: () => store.getState().auth.token,
    onSessionExpired: () => {
      store.dispatch(clearCredentials());
      store.dispatch(api.util.resetApiState());
      toast.info('Tu sesión ha expirado. Inicia sesión de nuevo.');
    },
  });

  let previous = store.getState().auth;
  store.subscribe(() => {
    const { auth } = store.getState();
    if (auth !== previous) {
      previous = auth;
      persistAuth(auth);
    }
  });
}
