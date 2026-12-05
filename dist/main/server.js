import { connectDatabase, disconnectDatabase, } from '../infrastructure/database/mongoose.js';
import { JsonLogger } from '../infrastructure/logging/JsonLogger.js';
import { createApp } from './app.js';
import { env } from './config/env.js';
const isProduction = env.NODE_ENV === 'production';
const logger = new JsonLogger(isProduction);
let httpServer;
let isShuttingDown = false;
async function shutdown(signal, exitCode = 0) {
    if (isShuttingDown) {
        return;
    }
    isShuttingDown = true;
    logger.info('Initiating graceful shutdown', { signal });
    const forceExitTimer = setTimeout(() => {
        logger.error('Graceful shutdown timed out; forcing exit', { signal });
        process.exit(1);
    }, 10_000);
    forceExitTimer.unref();
    try {
        if (httpServer !== undefined) {
            await new Promise((resolve, reject) => {
                httpServer?.close((err) => {
                    if (err !== undefined) {
                        reject(err);
                        return;
                    }
                    resolve();
                });
            });
            logger.info('HTTP server stopped accepting connections');
        }
        await disconnectDatabase(logger);
        process.exit(exitCode);
    }
    catch (err) {
        logger.error('Error during graceful shutdown', { err, signal });
        process.exit(1);
    }
}
process.on('SIGINT', () => {
    void shutdown('SIGINT', 0);
});
process.on('SIGTERM', () => {
    void shutdown('SIGTERM', 0);
});
process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise rejection', { err: reason });
    void shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { err });
    void shutdown('uncaughtException', 1);
});
async function bootstrap() {
    await connectDatabase(env.MONGODB_URI, logger);
    const app = createApp({
        logger,
        clientOrigin: env.CLIENT_ORIGIN,
        isProduction,
    });
    httpServer = app.listen(env.PORT, () => {
        logger.info('Server started', {
            port: env.PORT,
            environment: env.NODE_ENV,
        });
    });
    httpServer.on('error', (err) => {
        logger.error('HTTP server failed to start', { err });
        void shutdown('serverError', 1);
    });
}
void bootstrap().catch((err) => {
    logger.error('Fatal startup error', { err });
    process.exit(1);
});
//# sourceMappingURL=server.js.map