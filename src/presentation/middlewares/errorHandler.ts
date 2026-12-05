import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';
import { ZodError } from 'zod';
import type { ILogger } from '../../application/ports/ILogger.js';
import {
  DomainError,
  NotFoundError,
  type DomainErrorCode,
} from '../../domain/errors/DomainError.js';
import { sendError } from '../http/response.js';

const DOMAIN_ERROR_STATUS_MAP: Readonly<Record<DomainErrorCode, number>> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATE_TRANSITION: 409,
  INTERNAL_ERROR: 500,
};

function isMalformedJsonError(err: unknown): boolean {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    err.status === 400 &&
    'body' in err
  );
}

function isPayloadTooLargeError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    err.type === 'entity.too.large'
  );
}

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function createGlobalErrorHandler(
  logger: ILogger,
  isProduction: boolean,
): ErrorRequestHandler {
  return (
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err instanceof DomainError) {
      const statusCode = DOMAIN_ERROR_STATUS_MAP[err.code];

      if (statusCode >= 500) {
        logger.error('Domain internal error', {
          method: req.method,
          path: req.originalUrl,
          code: err.code,
          err,
        });
      } else {
        logger.warn('Domain error handled', {
          method: req.method,
          path: req.originalUrl,
          code: err.code,
          statusCode,
        });
      }

      sendError(res, statusCode, err.code, err.message, err.details);
      return;
    }

    if (err instanceof ZodError) {
      const issues = err.issues.map((issue) => ({
        field: issue.path.map(String).join('.') || 'body',
        message: issue.message,
      }));

      logger.warn('Request validation failed', {
        method: req.method,
        path: req.originalUrl,
        issueCount: issues.length,
      });

      sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed', {
        issues,
      });
      return;
    }

    if (isMalformedJsonError(err)) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON payload');
      return;
    }

    if (isPayloadTooLargeError(err)) {
      sendError(
        res,
        413,
        'VALIDATION_ERROR',
        'Request payload exceeds maximum allowed size',
      );
      return;
    }

    logger.error('Unhandled error', {
      method: req.method,
      path: req.originalUrl,
      err,
    });

    const message =
      !isProduction && err instanceof Error
        ? err.message
        : 'An unexpected error occurred';

    sendError(res, 500, 'INTERNAL_ERROR', message);
  };
}