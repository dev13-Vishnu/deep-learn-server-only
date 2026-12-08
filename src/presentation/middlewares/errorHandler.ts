import {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from 'express';
import { ZodError } from 'zod';
import { ILogger } from '../../application/ports/ILogger';
import {
  DomainError,
  DomainErrorCode,
  NotFoundError,
} from '../../domain/errors/DomainError';
import { sendError } from '../http/response';

const DOMAIN_ERROR_STATUS_MAP: Readonly<Record<DomainErrorCode, number>> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_ERROR: 500,
};

function getHttpStatus(err: unknown): number | undefined {
  if (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof err.status === 'number'
  ) {
    return err.status;
  }
  return undefined;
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

    const clientStatus = getHttpStatus(err);
    if (clientStatus === 400) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON payload');
      return;
    }

    if (clientStatus === 413) {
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