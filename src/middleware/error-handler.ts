import type { Request, Response, NextFunction } from 'express';

export interface AppError {
  message: string;
  code: string;
  status?: number;
}

/** Custom error type that carries an HTTP status and error code. */
export function createError(
  message: string,
  code: string,
  status = 500,
): AppError {
  const err = new Error(message);
  (err as unknown as AppError).code = code;
  (err as unknown as AppError).status = status;
  return err as unknown as AppError;
}

export const ERROR_CODES = {
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  INVALID_TOKEN: 'INVALID_TOKEN',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  USER_EXISTS: 'USER_EXISTS',
  RATE_LIMITED: 'RATE_LIMITED',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  SERVER_ERROR: 'SERVER_ERROR',
} as const;

/** Express error-handling middleware — consistent error shapes. */
export function errorHandler(
  _err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const err = _err as AppError;

  // Default to 500 with SERVER_ERROR
  const status = err.status ?? 500;
  const code = err.code ?? 'SERVER_ERROR';
  const message = err.message || 'Internal server error';

  // Never leak stacks in production
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[Error] ${code}: ${message}`, err);
  }

  res.status(status).json({ error: message, code });
}
