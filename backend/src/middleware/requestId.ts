import { randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.headers['x-request-id'];
  req.requestId =
    typeof incoming === 'string' && incoming.length <= 64
      ? incoming
      : `req_${randomBytes(8).toString('hex')}`;
  res.setHeader('X-Request-Id', req.requestId);
  next();
};
