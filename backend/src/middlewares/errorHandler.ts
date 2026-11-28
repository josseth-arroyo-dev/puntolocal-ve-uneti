import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';
import { ApiErrorDetail, sendError } from '../utils/response';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    logger.warn('Controlled application error', {
      code: err.code,
      statusCode: err.statusCode,
      path: req.originalUrl,
      method: req.method,
    });
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  logger.error('Unhandled server error', {
    path: req.originalUrl,
    method: req.method,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    errorMessage: err instanceof Error ? err.message : String(err),
  });

  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'Ocurrió un error interno en el servidor',
  );
}
