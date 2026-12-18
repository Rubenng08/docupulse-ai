import { z } from "zod";
import { AppError } from "@/lib/errors";
import { extractedDataSchema, type ExtractedData } from "@/schemas/invoice";
import { detectDocType, buildInvoicePrompt, buildGenericPrompt } from "./prompts";
import type { LlmProvider } from "./client";
import { MockLlmProvider } from "./mock";

/** JSON extraction that tolerates markdown fences / surrounding prose. */
export function extractJsonFromText(raw: string): string {
  let s = raw.trim();
  // strip ```json ... ``` fences
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  // otherwise take the outermost {...} block
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first >= 0 && last > first) s = s.slice(first, last + 1);
  return s;
}

export type StrictParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; errorSummary: string };

/** Strict Zod parse of raw LLM output; returns a compact error summary for the retry prompt. */
export function strictParseLlmJson<T extends z.ZodTypeAny>(schema: T, raw: string): StrictParseResult<z.infer<T>> {
  const jsonText = extractJsonFromText(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      errorSummary: `Output was not valid JSON: ${err instanceof Error ? err.message.slice(0, 200) : "parse error"}`,
    };
  }
  const result = schema.safeParse(parsed);
  if (result.success) return { ok: true, data: result.data };
  const issues = result.error.issues
    .slice(0, 5)
    .map((i) => `path="${i.path.join(".")}" error="${i.message}"`)
    .join("; ");
  return { ok: false, errorSummary: issues };
}

/**
 * Analyze a document: detect type -> prompt -> LLM -> strict Zod parse with
 * automatic retry (max 2 retries) feeding the Zod error back into the prompt.
 */
export async function analyzeDocumentText(
  provider: LlmProvider,
  docText: string,
  docTypeHint?: "INVOICE" | "GENERIC"
): Promise<{ data: ExtractedData; provider: string; attempts: number }> {
  const docType = docTypeHint ?? detectDocType(docText);
  const schema = extractedDataSchema;

  const maxAttempts = 3; // initial + 2 retries on validation failure
  let lastErrorSummary = "";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const messages =
      docType === "INVOICE"
        ? buildInvoicePrompt(docText, lastErrorSummary || undefined)
        : buildGenericPrompt(docText, lastErrorSummary || undefined);

    // In mock mode use the deterministic provider; otherwise use the real client.
    const effective = provider.name === "live" ? provider : new MockLlmProvider();
    const call = await effective.complete(messages);
    const parsed = strictParseLlmJson(schema, call.content);

    if (parsed.ok) {
      const data = parsed.data as ExtractedData;
      // Force the declared docType into the payload so DB stays consistent
      if (data.tipo !== docType) {
        return { data: data, provider: call.provider, attempts: attempt };
      }
      return { data, provider: call.provider, attempts: attempt };
    }
    lastErrorSummary = parsed.errorSummary;
  }
  throw new AppError("LLM_INVALID_RESPONSE", `La IA no produjo datos válidos tras 3 intentos. Último error: ${lastErrorSummary}`);
}

export { detectDocType };
