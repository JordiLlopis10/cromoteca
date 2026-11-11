import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import {
  AppError,
  DatabaseError,
  ErrorCategory,
  NotFoundError,
  ValidationError,
} from '../lib/errors';
import { logger } from '../lib/logger';
import { MAX_IMAGE_SIZE_MB } from '../services/image.service';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Ruta no encontrada: ${req.method} ${req.path}`));
};

function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return typeof error === 'object' && error !== null && 'type' in error && 'status' in error;
}

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;

  if (error instanceof multer.MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? new ValidationError(`La imagen supera el límite de ${MAX_IMAGE_SIZE_MB} MB`)
      : new ValidationError(`Error en la carga del archivo: ${error.message}`);
  }

  if (isBodyParserError(error) && error.status < 500) {
    return new ValidationError('El cuerpo de la petición no es válido');
  }

  if (error instanceof Error && error.name.startsWith('PrismaClient')) {
    return new DatabaseError('Error al acceder a la base de datos');
  }

  return null;
}

// Express identifica los manejadores de error por sus 4 parámetros.
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) {
    // Fallo a mitad de una respuesta en curso (exportación por streaming): el cliente
    // debe ver la descarga interrumpida, no un archivo aparentemente completo.
    logger.error('Error tras empezar la respuesta', {
      requestId: req.requestId,
      url: req.originalUrl,
      error: String(error),
    });
    res.destroy();
    return;
  }

  const appError = toAppError(error);
  const statusCode = appError?.statusCode ?? 500;

  const context = {
    requestId: req.requestId,
    method: req.method,
    url: req.originalUrl,
    userId: req.auth?.userId,
    statusCode,
  };
  if (statusCode >= 500) {
    logger.error(error instanceof Error ? error.message : 'Error desconocido', {
      ...context,
      stack: error instanceof Error ? error.stack : undefined,
    });
  } else {
    logger.info(appError?.message ?? 'Petición rechazada', context);
  }

  res.status(statusCode).json({
    error: {
      category: appError?.category ?? ErrorCategory.INTERNAL_SERVER_ERROR,
      message: appError?.message ?? 'Ha ocurrido un error inesperado',
      statusCode,
      details: appError?.details,
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
    },
  });
};
