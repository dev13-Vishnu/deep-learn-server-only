import { z } from 'zod';
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().min(1).max(65535),
    MONGODB_URI: z
        .string()
        .trim()
        .min(1, 'MONGODB_URI is required')
        .refine((uri) => uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://'), 'MONGODB_URI must start with mongodb:// or mongodb+srv://'),
    CLIENT_ORIGIN: z
        .url('CLIENT_ORIGIN must be a valid URL')
        .refine((origin) => {
        const parsed = new URL(origin);
        return ((parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
            !origin.endsWith('/') &&
            parsed.pathname === '/' &&
            parsed.search === '' &&
            parsed.hash === '');
    }, 'CLIENT_ORIGIN must be an http(s) origin without a path, query, hash, or trailing slash'),
});
function loadEnv() {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({
            field: issue.path.map(String).join('.') || 'ENV',
            message: issue.message,
        }));
        const failureLog = {
            timestamp: new Date().toISOString(),
            level: 'error',
            message: 'Environment validation failed. Refusing to start server.',
            issues,
        };
        process.stderr.write(`${JSON.stringify(failureLog)}\n`);
        process.exit(1);
    }
    return Object.freeze(parsed.data);
}
export const env = loadEnv();
//# sourceMappingURL=env.js.map