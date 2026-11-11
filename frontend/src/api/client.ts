import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

/** Req 8.7: la recuperación de datos no debe superar los 10 segundos. */
export const client = axios.create({ baseURL: API_BASE_URL, timeout: 10_000 });

interface ClientHandlers {
  getToken: () => string | null;
  onSessionExpired: () => void;
}

let handlers: ClientHandlers = {
  getToken: () => null,
  onSessionExpired: () => undefined,
};

/** La store se conecta aquí: así este módulo no depende de ella. */
export function configureClient(newHandlers: ClientHandlers): void {
  handlers = newHandlers;
}

client.interceptors.request.use((config) => {
  const token = handlers.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(undefined, (error: unknown) => {
  // Un 401 sin sesión es un login fallido; con sesión, que la sesión ya no vale.
  if (axios.isAxiosError(error) && error.response?.status === 401 && handlers.getToken()) {
    handlers.onSessionExpired();
  }
  return Promise.reject(error);
});
