import type { Response } from 'express';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface PaginatedData<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
): Response<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
  };
  return res.status(statusCode).json(payload);
}

export function sendPaginated<T>(
  res: Response,
  data: PaginatedData<T>,
  statusCode = 200,
): Response<ApiSuccessResponse<PaginatedData<T>>> {
  return sendSuccess(res, data, statusCode);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
): Response<ApiErrorResponse> {
  const error: ApiErrorPayload = {
    code,
    message,
  };

  if (details !== undefined) {
    error.details = details;
  }

  const payload: ApiErrorResponse = {
    success: false,
    error,
  };

  return res.status(statusCode).json(payload);
}