import type {
  ILogger,
  LogLevel,
  LogMeta,
} from '../../application/ports/ILogger.js';

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|authorization|cookie|signedurl|apikey|api_key|email/i;

export class JsonLogger implements ILogger {
  constructor(private readonly isProduction: boolean) {}

  public debug(message: string, meta?: LogMeta): void {
    if (this.isProduction) {
      return;
    }
    this.write('debug', message, meta);
  }

  public info(message: string, meta?: LogMeta): void {
    this.write('info', message, meta);
  }

  public warn(message: string, meta?: LogMeta): void {
    this.write('warn', message, meta);
  }

  public error(message: string, meta?: LogMeta): void {
    this.write('error', message, meta);
  }

  private write(level: LogLevel, message: string, meta?: LogMeta): void {
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (meta !== undefined) {
      entry.meta = this.sanitizeValue(meta, new WeakSet<object>());
    }

    const stream =
      level === 'warn' || level === 'error' ? process.stderr : process.stdout;

    try {
      stream.write(`${JSON.stringify(entry)}\n`);
    } catch (err: unknown) {
      const fallback = {
        timestamp: new Date().toISOString(),
        level: 'error',
        message: 'Failed to serialize structured log entry',
        serializationError:
          err instanceof Error ? err.message : 'Unknown serialization error',
      };
      process.stderr.write(`${JSON.stringify(fallback)}\n`);
    }
  }

  private isSensitiveKey(key: string): boolean {
    return SENSITIVE_KEY_PATTERN.test(key);
  }

  private sanitizeValue(value: unknown, seen: WeakSet<object>): unknown {
    if (
      value === null ||
      value === undefined ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return value;
    }

    if (typeof value === 'bigint') {
      return value.toString();
    }

    if (typeof value === 'symbol' || typeof value === 'function') {
      return String(value);
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    if (typeof value === 'object') {
      if (seen.has(value)) {
        return '[Circular]';
      }

      seen.add(value);
      try {
        if (value instanceof Error) {
          const serializedError: Record<string, unknown> = {
            name: value.name,
            message: value.message,
          };

          if ('code' in value && typeof value.code === 'string') {
            serializedError.code = value.code;
          }

          if (!this.isProduction && value.stack !== undefined) {
            serializedError.stack = value.stack;
          }

          return serializedError;
        }

        if (Array.isArray(value)) {
          return value.map((item) => this.sanitizeValue(item, seen));
        }

        const sanitizedObject: Record<string, unknown> = {};
        for (const [key, entryValue] of Object.entries(value)) {
          if (this.isSensitiveKey(key)) {
            sanitizedObject[key] = '[REDACTED]';
          } else {
            sanitizedObject[key] = this.sanitizeValue(entryValue, seen);
          }
        }
        return sanitizedObject;
      } finally {
        seen.delete(value);
      }
    }

    return String(value);
  }
}