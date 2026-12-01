import type { Response } from 'express';
import type { ApiResponse } from '../../../shared/types';

export function sendSuccess<T>(res: Response, data: T, message?: string, status = 200): Response {
  const payload: ApiResponse<T> = { success: true, data };
  if (message) payload.message = message;
  return res.status(status).json(payload);
}

export function sendError(res: Response, message: string, status = 400): Response {
  const payload: ApiResponse<never> = { success: false, message };
  return res.status(status).json(payload);
}
