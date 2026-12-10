import { z } from 'zod';

const boolFromString = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

/**
 * Environment is validated once at boot. Secrets live only here — nothing is
 * hard-coded in the source (the top security failure of today's app).
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_MODE: z.enum(['postgres', 'embedded']).default('postgres'),
    DATABASE_URL: z.string().url().optional(),
    EMBEDDED_PG_DATA_DIR: z.string().default('./.pglite'),
    API_PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((s) =>
        s
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      ),

    JWT_ACCESS_SECRET: z.string().min(16),
    JWT_REFRESH_SECRET: z.string().min(16),
    ACCESS_TOKEN_TTL: z.coerce.number().int().positive().default(900),
    REFRESH_TOKEN_TTL: z.coerce.number().int().positive().default(2_592_000),
    COOKIE_SECURE: boolFromString.optional(),

    STORAGE_DIR: z.string().default('./storage'),
    MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10_485_760),

    MAIL_FROM: z.string().default('no-reply@oriachad.dz'),
    MAIL_TRANSPORT: z.enum(['console', 'smtp', 'memory']).default('console'),

    JOBS_ENABLED: boolFromString.default(true),
    HELPDESK_CAPTURE_LEVEL: z.enum(['FULL', 'TECHNICAL']).default('FULL'),
    /** Public address of the web app, for links in emails. Defaults to the first CORS origin. */
    WEB_APP_URL: z.string().url().optional(),

    SEED_ADMIN_EMAIL: z.string().email().optional(),
    SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.DATABASE_MODE === 'postgres' && !env.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'is required when DATABASE_MODE=postgres',
      });
    }

    if (env.NODE_ENV !== 'production') return;
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
      const value = env[key];
      if (value.length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'must be at least 32 characters in production',
        });
      }
      if (value.startsWith('change-me')) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'still holds the example value' });
      }
    }
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'must differ from JWT_ACCESS_SECRET',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Pure core of loadEnv: validate an environment map or throw listing every issue. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

let cached: Env | null = null;

export function loadEnv(): Env {
  if (!cached) cached = parseEnv(process.env);
  return cached;
}

/** Tests change env vars between files; this drops the cached copy. */
export function resetEnvCache(): void {
  cached = null;
}

export const ENV = Symbol('ENV');
