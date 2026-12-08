import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { ILogger } from '../application/ports/ILogger';
import { ForbiddenError } from '../domain/errors/DomainError';
import { sendSuccess } from '../presentation/http/response';
import {
  createGlobalErrorHandler,
  notFoundHandler,
} from '../presentation/middlewares/errorHandler';

export interface CreateAppDependencies {
  readonly logger: ILogger;
  readonly clientOrigin: string;
  readonly isProduction: boolean;
}

export function createApp({
  logger,
  clientOrigin,
  isProduction,
}: CreateAppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (requestOrigin === undefined || requestOrigin === clientOrigin) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', (_req: Request, res: Response) => {
    sendSuccess(res, {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use(notFoundHandler);
  app.use(createGlobalErrorHandler(logger, isProduction));

  return app;
}