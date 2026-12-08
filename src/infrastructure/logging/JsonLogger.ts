import { ILogger, LogLevel, LogMeta } from '../../application/ports/ILogger';

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|authorization|cookie|apikey|api_key|email/i;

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
      entry.meta = this.sanitizeValue(meta);
    }

    const stream =
      level === 'warn' || level === 'error' ? process.stderr : process.stdout;

    stream.write(`${JSON.stringify(entry)}\n`);
  }

  private sanitizeValue(value: unknown): unknown {
    if (value instanceof Date) {
      return value.toISOString();
    }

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
      return value.map((item) => this.sanitizeValue(item));
    }

    if (typeof value === 'object' && value !== null) {
      const sanitized: Record<string, unknown> = {};
      for (const [key, entryValue] of Object.entries(value)) {
        sanitized[key] = SENSITIVE_KEY_PATTERN.test(key)
          ? '[REDACTED]'
          : this.sanitizeValue(entryValue);
      }
      return sanitized;
    }

    return value;
  }
}