import type { NextFunction, Request, Response } from 'express';
import { logApp } from '../utils/app-logger.util';

const isHttpClientError = (error: unknown): error is { status: number } =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  typeof error.status === 'number' &&
  error.status >= 400 &&
  error.status < 500;

// Final error handler: replaces Express' default one, which renders the stack trace outside production.
// The details stay in the server logs, the client only gets the standard JSON error shape.
export const errorHandlerMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const status = isHttpClientError(error) ? error.status : 500;
  logApp.error('[HTTP] Unhandled request error', { error });
  res.status(status).json({
    errors: [
      {
        message: status === 500 ? 'Internal server error' : 'Bad request',
        extensions: {
          code: status === 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST',
        },
      },
    ],
  });
};
