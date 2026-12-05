const SENSITIVE_KEY_PATTERN = /password|passwd|secret|token|authorization|cookie|signedurl|apikey|api_key|email/i;
export class JsonLogger {
    isProduction;
    constructor(isProduction) {
        this.isProduction = isProduction;
    }
    debug(message, meta) {
        if (this.isProduction) {
            return;
        }
        this.write('debug', message, meta);
    }
    info(message, meta) {
        this.write('info', message, meta);
    }
    warn(message, meta) {
        this.write('warn', message, meta);
    }
    error(message, meta) {
        this.write('error', message, meta);
    }
    write(level, message, meta) {
        const entry = {
            timestamp: new Date().toISOString(),
            level,
            message,
        };
        if (meta !== undefined) {
            entry.meta = this.sanitizeValue(meta, new WeakSet());
        }
        const stream = level === 'warn' || level === 'error' ? process.stderr : process.stdout;
        try {
            stream.write(`${JSON.stringify(entry)}\n`);
        }
        catch (err) {
            const fallback = {
                timestamp: new Date().toISOString(),
                level: 'error',
                message: 'Failed to serialize structured log entry',
                serializationError: err instanceof Error ? err.message : 'Unknown serialization error',
            };
            process.stderr.write(`${JSON.stringify(fallback)}\n`);
        }
    }
    isSensitiveKey(key) {
        return SENSITIVE_KEY_PATTERN.test(key);
    }
    sanitizeValue(value, seen) {
        if (value === null ||
            value === undefined ||
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean') {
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
                    const serializedError = {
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
                const sanitizedObject = {};
                for (const [key, entryValue] of Object.entries(value)) {
                    if (this.isSensitiveKey(key)) {
                        sanitizedObject[key] = '[REDACTED]';
                    }
                    else {
                        sanitizedObject[key] = this.sanitizeValue(entryValue, seen);
                    }
                }
                return sanitizedObject;
            }
            finally {
                seen.delete(value);
            }
        }
        return String(value);
    }
}
//# sourceMappingURL=JsonLogger.js.map