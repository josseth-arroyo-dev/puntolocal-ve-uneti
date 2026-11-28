import { Response } from 'express';

export interface ApiSuccessResponse<T> {
  ok: true;
  message: string;
  data: T;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  ok: false;
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Operación completada',
  statusCode = 200,
): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({
    ok: true,
    message,
    data,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details: ApiErrorDetail[] = [],
): Response<ApiErrorResponse> {
  return res.status(statusCode).json({
    ok: false,
    error: {
      code,
      message,
      details,
    },
  });
}
