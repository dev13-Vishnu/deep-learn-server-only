import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, {} from 'express';
import helmet from 'helmet';
import { ForbiddenError } from '../domain/errors/DomainError.js';
import { sendSuccess } from '../presentation/http/response.js';
import { createGlobalErrorHandler, notFoundHandler, } from '../presentation/middlewares/errorHandler.js';
export function createApp({ logger, clientOrigin, isProduction, }) {
    const app = express();
    app.disable('x-powered-by');
    app.set('trust proxy', 1);
    app.use(helmet());
    app.use(cors({
        origin: (requestOrigin, callback) => {
            if (requestOrigin === undefined || requestOrigin === clientOrigin) {
                callback(null, true);
                return;
            }
            callback(new ForbiddenError('Origin not allowed by CORS'));
        },
        credentials: true,
    }));
    // Payment webhooks (/api/v1/webhooks/*) will mount with express.raw() here in Module 5
    // strictly BEFORE global express.json() to preserve raw request bytes for signature checks.
    app.use(express.json({ limit: '100kb' }));
    app.use(express.urlencoded({ extended: false, limit: '100kb' }));
    app.use(cookieParser());
    app.get('/api/v1/health', (_req, res) => {
        sendSuccess(res, {
            status: 'ok',
            timestamp: new Date().toISOString(),
        });
    });
    app.use(notFoundHandler);
    app.use(createGlobalErrorHandler(logger, isProduction));
    return app;
}
//# sourceMappingURL=app.js.map