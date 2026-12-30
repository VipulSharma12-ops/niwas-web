import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().url("REDIS_URL must be a valid Redis URI").optional(),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters"),
  CAPTCHA_SECRET_KEY: z.string().optional(),
  APP_ORIGIN: z.string().url().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL || undefined,
    SESSION_SECRET: process.env.SESSION_SECRET,
    CAPTCHA_SECRET_KEY: process.env.CAPTCHA_SECRET_KEY || undefined,
    APP_ORIGIN: process.env.APP_ORIGIN,
  });

  if (!parsed.success) {
    // Log field names only — never print secret values
    const missingFields = parsed.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");
    throw new Error(
      `Invalid server environment configuration. Check fields: ${missingFields}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}