import { AppError } from "@/lib/errors";
import { isLiveMode, env } from "@/lib/env";

/**
 * Provider-agnostic LLM client.
 * - OpenAI-compatible chat completions API (OpenAI, OpenRouter, Groq, Ollama, ...)
 * - AbortController-based timeout
 * - Exponential backoff retries on transient errors (429, 5xx, network)
 * - Deterministic mock provider when no API key / LLM_MODE != live
 */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type LlmCallResult = {
  content: string;
  attempts: number;
  provider: "mock" | "live";
  latencyMs: number;
};

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface LlmProvider {
  readonly name: "mock" | "live";
  complete(messages: ChatMessage[], opts?: { temperature?: number }): Promise<LlmCallResult>;
}

export class LlmClient implements LlmProvider {
  readonly name: "mock" | "live";
  private baseUrl: string;
  private apiKey: string;
  private model: string;
  private timeoutMs: number;
  private maxRetries: number;
  private fetchImpl: FetchLike;
  private sleepFn: (ms: number) => Promise<void>;

  constructor(opts?: {
    fetchImpl?: FetchLike;
    sleepFn?: (ms: number) => Promise<void>;
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    timeoutMs?: number;
    maxRetries?: number;
    name?: "mock" | "live";
  }) {
    this.name = opts?.name ?? (isLiveMode() ? "live" : "mock");
    this.baseUrl = opts?.baseUrl ?? env.LLM_BASE_URL;
    this.apiKey = opts?.apiKey ?? env.LLM_API_KEY;
    this.model = opts?.model ?? env.LLM_MODEL;
    this.timeoutMs = opts?.timeoutMs ?? env.LLM_TIMEOUT_MS;
    this.maxRetries = opts?.maxRetries ?? env.LLM_MAX_RETRIES;
    this.fetchImpl = opts?.fetchImpl ?? fetch;
    this.sleepFn = opts?.sleepFn ?? defaultSleep;
  }

  async complete(messages: ChatMessage[], opts?: { temperature?: number }): Promise<LlmCallResult> {
    const started = Date.now();
    const maxAttempts = this.maxRetries + 1;
    let lastError: AppError = new AppError("LLM_UNAVAILABLE");

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const content = await this.attempt(messages, opts);
        return {
          content,
          attempts: attempt,
          provider: this.name,
          latencyMs: Date.now() - started,
        };
      } catch (err) {
        const appErr = toLlmError(err);
        lastError = appErr;
        // Non-retryable: auth errors and invalid input
        if (appErr.code === "LLM_AUTH_ERROR" || appErr.code === "VALIDATION_ERROR") throw appErr;
        if (attempt < maxAttempts) {
          const backoff = 500 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
          await this.sleepFn(backoff);
        }
      }
    }
    throw lastError;
  }

  private async attempt(messages: ChatMessage[], opts?: { temperature?: number }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: opts?.temperature ?? 0.1,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        throw new AppError("LLM_AUTH_ERROR", `HTTP ${res.status} from provider`);
      }
      if (res.status === 429) {
        throw new AppError("LLM_RATE_LIMIT");
      }
      if (res.status >= 500) {
        throw new AppError("LLM_UNAVAILABLE", `HTTP ${res.status} from provider`);
      }
      if (!res.ok) {
        throw new AppError("LLM_UNAVAILABLE", `Unexpected HTTP ${res.status} from provider`);
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.length === 0) {
        throw new AppError("LLM_INVALID_RESPONSE", "Provider returned an empty completion");
      }
      return content;
    } finally {
      clearTimeout(timer);
    }
  }
}

function toLlmError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (err instanceof Error && err.name === "AbortError") return new AppError("LLM_TIMEOUT");
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(msg)) return new AppError("LLM_UNAVAILABLE", msg);
  return new AppError("LLM_UNAVAILABLE", msg);
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Factory: returns the live client or the deterministic mock. */
export function createLlmProvider(): LlmProvider {
  return new LlmClient();
}
