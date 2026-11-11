import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { errorHandler } from '../../src/middleware/errorHandler';
import { DuplicateError, ErrorCategory } from '../../src/lib/errors';

function fakeResponse(headersSent = false) {
  const res = { headersSent, status: jest.fn(), json: jest.fn(), destroy: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

const req = { requestId: 'req_1', method: 'GET', originalUrl: '/api/x' } as unknown as Request;
const next = jest.fn() as NextFunction;

function handle(error: unknown, res = fakeResponse()) {
  errorHandler(error, req, res as unknown as Response, next);
  return res;
}

const bodyOf = (res: ReturnType<typeof fakeResponse>) => res.json.mock.calls[0]?.[0].error;

describe('errorHandler', () => {
  it('responde con el formato común a los errores de la aplicación', () => {
    const res = handle(new DuplicateError('Ya existe', { cardId: 'c1' }));

    expect(res.status).toHaveBeenCalledWith(409);
    expect(bodyOf(res)).toMatchObject({
      category: ErrorCategory.DUPLICATE_ERROR,
      message: 'Ya existe',
      statusCode: 409,
      details: { cardId: 'c1' },
      requestId: 'req_1',
      timestamp: expect.any(String),
    });
  });

  it('no filtra detalles de los errores inesperados', () => {
    const res = handle(new Error('password=secreto en la cadena de conexión'));

    expect(res.status).toHaveBeenCalledWith(500);
    expect(bodyOf(res)).toMatchObject({
      category: ErrorCategory.INTERNAL_SERVER_ERROR,
      message: 'Ha ocurrido un error inesperado',
    });
  });

  it('traduce el límite de tamaño de la carga', () => {
    const res = handle(new multer.MulterError('LIMIT_FILE_SIZE'));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(bodyOf(res).message).toContain('10 MB');
  });

  it('clasifica los errores de Prisma como errores de base de datos', () => {
    const error = Object.assign(new Error("Can't reach database"), {
      name: 'PrismaClientInitializationError',
    });

    const res = handle(error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(bodyOf(res)).toMatchObject({
      category: ErrorCategory.DATABASE_ERROR,
      message: 'Error al acceder a la base de datos',
    });
  });

  it('si la respuesta ya empezó corta la conexión en lugar de responder', () => {
    const res = handle(new Error('fallo a mitad del streaming'), fakeResponse(true));

    expect(res.destroy).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });
});
