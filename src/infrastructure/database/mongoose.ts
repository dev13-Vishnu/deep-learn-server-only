import mongoose from 'mongoose';
import type { ILogger } from '../../application/ports/ILogger.js';

let listenersRegistered = false;

export async function connectDatabase(
  uri: string,
  logger: ILogger,
): Promise<void> {
  mongoose.set('strictQuery', true);

  if (!listenersRegistered) {
    mongoose.connection.on('error', (err: unknown) => {
      logger.error('MongoDB runtime connection error', { err });
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB connection disconnected');
    });

    listenersRegistered = true;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
  });

  logger.info('MongoDB connected', {
    host: mongoose.connection.host,
    database: mongoose.connection.name,
  });
}

export async function disconnectDatabase(logger: ILogger): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
  logger.info('MongoDB connection closed cleanly');
}