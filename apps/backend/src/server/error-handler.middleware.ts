import type { NextFunction, Request, Response } from 'express';
import { logApp } from '../utils/app-logger.util';
import { ErrorType } from '../utils/error/error.type';

interface HttpClientError {
  status: number;
  type?: unknown;
}

// body-parser and http-errors set `status` (e.g. 400 for a malformed JSON body, 413 for a body over the limit)
const isHttpClientError = (error: unknown): error is HttpClientError =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  typeof error.status === 'number' &&
  error.status >= 400 &&
  error.status < 500;

// The client keeps the status but never the detail: one generic message per class of error.
const CLIENT_ERROR = { message: 'Bad request', code: ErrorType.BadRequest };
const SERVER_ERROR = {
  message: 'Internal server error',
  code: ErrorType.UnknownError,
};

// Final error handler: replaces Express' default one, which renders the stack trace outside production.
export const errorHandlerMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (res.headersSent) {
    // Express' default handler only closes the connection here: it writes nothing more to the client
    next(error);
    return;
  }

  if (isHttpClientError(error)) {
    // The client can trigger these at will, and body-parser errors carry the raw body (it may hold
    // credentials): log the status and kind only
    logApp.warn('[HTTP] Request rejected', {
      status: error.status,
      type: error.type,
    });
    res.status(error.status).json({
      errors: [
        {
          message: CLIENT_ERROR.message,
          extensions: { code: CLIENT_ERROR.code },
        },
      ],
    });
    return;
  }

  logApp.error('[HTTP] Unhandled request error', { error });
  res.status(500).json({
    errors: [
      {
        message: SERVER_ERROR.message,
        extensions: { code: SERVER_ERROR.code },
      },
    ],
  });
};
