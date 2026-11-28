import { Request, Response } from 'express';
import { sendError } from '../utils/response';

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(
    res,
    404,
    'ROUTE_NOT_FOUND',
    `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  );
}
