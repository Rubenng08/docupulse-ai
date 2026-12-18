import { describe, it, expect } from "vitest";
import { TfidfIndex, tokenize } from "@/services/rag/retrieval";

const CHUNKS = [
  { index: 0, content: "La factura FA-2024-001 tiene un importe total de 1.210,00 EUR con IVA del 21%.", page: 1 },
  { index: 1, content: "El plazo de vencimiento de la factura es el 15 de marzo de 2024.", page: 1 },
  { index: 2, content: "El contrato se firma en Madrid entre Servicios Nova y Cliente Ejemplo.", page: 2 },
];

describe("tokenize", () => {
  it("lowercases, strips accents and removes stopwords", () => {
    expect(tokenize("La FACTURACIÓN nº 123")).toEqual(["facturacion", "123"]);
    expect(tokenize("que es el importe")).toEqual(["importe"]);
  });
});

describe("TfidfIndex", () => {
  it("ranks the most relevant chunk first", () => {
    const idx = new TfidfIndex(CHUNKS);
    const results = idx.search("importe total de la factura", 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].chunk.index).toBe(0);
  });

  it("finds dates chunk for a date question", () => {
    const idx = new TfidfIndex(CHUNKS);
    const results = idx.search("cuándo vence el plazo de pago", 3);
    expect(results[0].chunk.index).toBe(1);
  });

  it("returns empty for a completely unrelated query", () => {
    const idx = new TfidfIndex(CHUNKS);
    expect(idx.search("zzzqqq wwww")).toEqual([]);
  });

  it("gives a boost to exact phrase matches", () => {
    const idx = new TfidfIndex(CHUNKS);
    const results = idx.search("Servicios Nova", 3);
    expect(results[0].chunk.index).toBe(2);
  });

  it("respects topK", () => {
    const idx = new TfidfIndex(CHUNKS);
    expect(idx.search("factura vencimiento contrato", 2).length).toBeLessThanOrEqual(2);
  });

  it("handles an empty index", () => {
    const idx = new TfidfIndex([]);
    expect(idx.search("factura")).toEqual([]);
  });
});
