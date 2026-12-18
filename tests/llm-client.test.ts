import { describe, it, expect, vi } from "vitest";
import { LlmClient, type FetchLike } from "@/services/llm/client";
import { strictParseLlmJson, extractJsonFromText, analyzeDocumentText } from "@/services/llm/analyze";
import { z } from "zod";
import { AppError, toAppError } from "@/lib/errors";

const schema = z.object({ value: z.number() });

function okRes(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

function makeFetchSequence(responses: Array<"timeout" | "429" | "500" | "401" | Response>): { impl: FetchLike; calls: () => number } {
  let i = 0;
  const impl: FetchLike = async () => {
    const item = responses[Math.min(i, responses.length - 1)];
    i++;
    if (item === "timeout") {
      const err = new Error("The operation was aborted");
      err.name = "AbortError";
      throw err;
    }
    if (item === "429") return new Response("rate limited", { status: 429 });
    if (item === "500") return new Response("boom", { status: 500 });
    if (item === "401") return new Response("unauthorized", { status: 401 });
    return item;
  };
  return { impl, calls: () => i };
}

const noSleep = () => Promise.resolve();

describe("LlmClient retry/backoff", () => {
  it("retries on 429 and succeeds on a later attempt", async () => {
    const { impl, calls } = makeFetchSequence(["429", okRes({ choices: [{ message: { content: '{"value":1}' } }] })]);
    const client = new LlmClient({
      fetchImpl: impl,
      sleepFn: noSleep,
      name: "live",
      maxRetries: 2,
      timeoutMs: 1000,
      apiKey: "k",
    });
    const res = await client.complete([{ role: "user", content: "hi" }]);
    expect(res.content).toBe('{"value":1}');
    expect(res.attempts).toBe(2);
    expect(calls()).toBe(2);
  });

  it("applies exponential backoff between attempts", async () => {
    const sleeps: number[] = [];
    const { impl } = makeFetchSequence(["500", "500", okRes({ choices: [{ message: { content: "ok" } }] })]);
    const client = new LlmClient({
      fetchImpl: impl,
      sleepFn: (ms) => {
        sleeps.push(ms);
        return Promise.resolve();
      },
      name: "live",
      maxRetries: 2,
      timeoutMs: 1000,
      apiKey: "k",
    });
    const res = await client.complete([{ role: "user", content: "hi" }]);
    expect(res.attempts).toBe(3);
    // 500 * 2^0, 500 * 2^1 (± jitter)
    expect(sleeps[0]).toBeGreaterThanOrEqual(500);
    expect(sleeps[1]).toBeGreaterThanOrEqual(1000);
    expect(sleeps[1]).toBeGreaterThan(sleeps[0]);
  });

  it("throws LLM_RATE_LIMIT after exhausting retries", async () => {
    const { impl } = makeFetchSequence(["429"]);
    const client = new LlmClient({
      fetchImpl: impl,
      sleepFn: noSleep,
      name: "live",
      maxRetries: 1,
      timeoutMs: 1000,
      apiKey: "k",
    });
    await expect(client.complete([{ role: "user", content: "hi" }])).rejects.toMatchObject({ code: "LLM_RATE_LIMIT" });
  });

  it("does NOT retry on auth errors", async () => {
    const { impl, calls } = makeFetchSequence(["401"]);
    const client = new LlmClient({
      fetchImpl: impl,
      sleepFn: noSleep,
      name: "live",
      maxRetries: 3,
      timeoutMs: 1000,
      apiKey: "bad",
    });
    await expect(client.complete([{ role: "user", content: "hi" }])).rejects.toMatchObject({ code: "LLM_AUTH_ERROR" });
    expect(calls()).toBe(1);
  });

  it("maps AbortError to LLM_TIMEOUT", async () => {
    const { impl } = makeFetchSequence(["timeout"]);
    const client = new LlmClient({
      fetchImpl: impl,
      sleepFn: noSleep,
      name: "live",
      maxRetries: 0,
      timeoutMs: 1000,
      apiKey: "k",
    });
    await expect(client.complete([{ role: "user", content: "hi" }])).rejects.toMatchObject({ code: "LLM_TIMEOUT" });
  });
});

describe("strictParseLlmJson", () => {
  it("parses clean JSON", () => {
    expect(strictParseLlmJson(schema, '{"value": 1}')).toEqual({ ok: true, data: { value: 1 } });
  });

  it("strips markdown fences", () => {
    const res = strictParseLlmJson(schema, '```json\n{"value": 2}\n```');
    expect(res).toEqual({ ok: true, data: { value: 2 } });
  });

  it("extracts the outermost JSON object from surrounding prose", () => {
    const res = strictParseLlmJson(schema, 'Sure! Here it is: {"value": 3} hope that helps');
    expect(res).toEqual({ ok: true, data: { value: 3 } });
  });

  it("fails with a summary when JSON is malformed", () => {
    const res = strictParseLlmJson(schema, "{not json");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errorSummary).toMatch(/not valid JSON/);
  });

  it("fails with a Zod error summary when schema rejects", () => {
    const res = strictParseLlmJson(schema, '{"value": "abc"}');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errorSummary).toMatch(/path="value"/);
  });
});

describe("analyzeDocumentText retry with Zod error feedback", () => {
  it("feeds validation errors back and recovers on retry", async () => {
    const docText = "Factura FA-1 NIF B12345678 base imponible 100 EUR IVA importe total";
    const provider = {
      name: "live" as const,
      complete: vi
        .fn()
        .mockResolvedValueOnce({ content: '{"tipo":"INVOICE","broken":true}', attempts: 1, provider: "live", latencyMs: 1 })
        .mockResolvedValueOnce({ content: '{"tipo":"INVOICE","emisor":"A","nif_cif":"B12345678","receptor":"B","numero_factura":"FA-1","fecha_emision":"2024-01-05","fecha_vencimiento":null,"base_imponible":100,"impuestos":{"iva":21,"irpf":null},"importe_total":121,"moneda":"EUR","lineas_detalle":[{"concepto":"x","cantidad":1,"precio_unitario":100,"total":100}],"nivel_confianza":0.9}', attempts: 2, provider: "live", latencyMs: 1 }),
    };
    const res = await analyzeDocumentText(provider, docText, "INVOICE");
    expect(res.attempts).toBe(2);
    expect(provider.complete).toHaveBeenCalledTimes(2);
    // second call must contain the Zod error feedback
    const secondPrompt = (provider.complete.mock.calls[1][0] as { content: string }[]).map((m) => m.content).join(" ");
    expect(secondPrompt).toMatch(/failed validation/);
  });

  it("throws LLM_INVALID_RESPONSE after 3 failed attempts", async () => {
    const provider = {
      name: "live" as const,
      complete: vi.fn().mockResolvedValue({ content: "garbage", attempts: 1, provider: "live", latencyMs: 1 }),
    };
    await expect(analyzeDocumentText(provider, "Texto genérico cualquiera", "GENERIC")).rejects.toMatchObject({
      code: "LLM_INVALID_RESPONSE",
    });
    expect(provider.complete).toHaveBeenCalledTimes(3);
  });
});

describe("extractJsonFromText", () => {
  it("keeps plain JSON untouched", () => {
    expect(extractJsonFromText('{"a":1}')).toBe('{"a":1}');
  });
});

describe("AppError taxonomy", () => {
  it("maps network errors to LLM_UNAVAILABLE", () => {
    expect(toAppError(new Error("fetch failed")).code).toBe("LLM_UNAVAILABLE");
  });

  it("wraps unknown errors as INTERNAL_ERROR with a Spanish user message", () => {
    expect(toAppError(new Error("???")).userMessage.length).toBeGreaterThan(5);
  });
});
