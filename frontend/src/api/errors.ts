import axios from 'axios';

export interface ApiError {
  /** null si no llegó respuesta del servidor. */
  status: number | null;
  category?: string;
  message: string;
  details?: Record<string, string>;
}

interface ErrorBody {
  error?: {
    category?: string;
    message?: string;
    details?: Record<string, string>;
  };
}

const CONNECTION_MESSAGE = 'No se ha podido conectar con el servidor. Inténtalo de nuevo.';
const TIMEOUT_MESSAGE = 'El servidor ha tardado demasiado en responder. Inténtalo de nuevo.';
const UNEXPECTED_MESSAGE = 'Ha ocurrido un error inesperado. Inténtalo de nuevo.';

export function toApiError(error: unknown): ApiError {
  if (!axios.isAxiosError<ErrorBody>(error)) {
    return { status: null, message: UNEXPECTED_MESSAGE };
  }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return { status: null, message: TIMEOUT_MESSAGE };
  }
  if (!error.response) {
    return { status: null, message: CONNECTION_MESSAGE };
  }

  const body = error.response.data?.error;
  return {
    status: error.response.status,
    category: body?.category,
    message: body?.message ?? UNEXPECTED_MESSAGE,
    details: body?.details,
  };
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'message' in value && 'status' in value;
}

export function errorMessage(error: unknown): string {
  return isApiError(error) ? error.message : UNEXPECTED_MESSAGE;
}

/** true si el fallo es del servidor o la red, no de los datos enviados. */
export function isPersistenceFailure(error: ApiError): boolean {
  return error.status === null || error.status >= 500;
}
