import { describe, it, expect } from "vitest";
import { MockLlmProvider, mockChatAnswer } from "@/services/llm/mock";
import { detectDocType } from "@/services/llm/prompts";
import { extractedDataSchema } from "@/schemas/invoice";
import { buildInvoicePrompt, buildGenericPrompt } from "@/services/llm/prompts";

describe("MockLlmProvider determinism", () => {
  it("returns the exact same output for the same prompt", async () => {
    const p = new MockLlmProvider();
    const prompt = buildInvoicePrompt("Factura de Servicios Nova. NIF B12345678. Base imponible 1000 EUR.");
    const a = await p.complete(prompt);
    const b = await p.complete(prompt);
    expect(a.content).toBe(b.content);
    expect(a.provider).toBe("mock");
  });

  it("produces schema-valid invoice JSON", async () => {
    const p = new MockLlmProvider();
    const res = await p.complete(buildInvoicePrompt("Factura número FA-2024-01, NIF B12345678, IVA 21%."));
    const parsed = extractedDataSchema.safeParse(JSON.parse(res.content));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.tipo).toBe("INVOICE");
  });

  it("produces schema-valid generic JSON", async () => {
    const p = new MockLlmProvider();
    const res = await p.complete(buildGenericPrompt("Contrato de prestación de servicios entre las partes."));
    const parsed = extractedDataSchema.safeParse(JSON.parse(res.content));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.tipo).toBe("GENERIC");
  });
});

describe("mockChatAnswer", () => {
  const chunks = [
    { index: 0, page: 1, content: "El importe total de la factura es 1.210,00 EUR con IVA incluido." },
    { index: 1, page: 2, content: "El vencimiento de pago es el 15 de marzo de 2024." },
  ];

  it("answers from the relevant chunk with citations", () => {
    const res = mockChatAnswer("¿Cuál es el importe total de la factura?", chunks);
    expect(res.found).toBe(true);
    expect(res.answer).toContain("1.210");
    expect(res.citations.length).toBeGreaterThan(0);
    expect(res.citations[0].chunkIndex).toBe(0);
  });

  it("refuses to answer when the info is not in the document (anti-hallucination)", () => {
    const res = mockChatAnswer("¿Cuál es el color favorito del CEO de Marte?", chunks);
    expect(res.found).toBe(false);
    expect(res.answer).toContain("No encuentro esa información");
    expect(res.citations).toEqual([]);
  });
});

describe("detectDocType", () => {
  it("detects invoices with >= 2 signals", () => {
    expect(detectDocType("FACTURA FA-2024-1\nNIF: B12345678\nBase imponible: 1000,00 EUR\nIVA: 210,00 EUR\nImporte total: 1.210,00 EUR")).toBe("INVOICE");
  });

  it("returns GENERIC for plain text", () => {
    expect(detectDocType("Contrato de arrendamiento firmado en Madrid entre las partes.")).toBe("GENERIC");
  });
});
