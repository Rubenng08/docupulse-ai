import { z } from "zod";

/**
 * Environment configuration, parsed once with Zod so misconfiguration
 * fails fast and loudly instead of producing mysterious runtime errors.
 */
const envSchema = z.object({
  LLM_API_KEY: z.string().optional().default(""),
  LLM_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  LLM_MODEL: z.string().default("gpt-4o-mini"),
  LLM_MODE: z.enum(["mock", "live"]).default("mock"),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(2),
  DATABASE_URL: z.string().default("file:./dev.db"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment configuration. Check .env against .env.example.");
}

export const env = parsed.data;

/**
 * Live mode requires both an explicit LLM_MODE=live and an API key.
 * Everything else falls back to the deterministic mock provider.
 */
export function isLiveMode(): boolean {
  return env.LLM_MODE === "live" && env.LLM_API_KEY.length > 0;
}

export const MAX_UPLOAD_BYTES = Math.floor(env.MAX_UPLOAD_MB * 1024 * 1024);
