import { describe, it, expect } from "vitest";
import { chunkText, chunkPages } from "@/services/rag/chunking";

describe("chunkText", () => {
  it("returns a single chunk for short text", () => {
    const chunks = chunkText("Hola, esto es un documento corto.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].index).toBe(0);
    expect(chunks[0].content).toContain("documento corto");
  });

  it("returns empty for empty/whitespace text", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\t ")).toEqual([]);
  });

  it("splits long text into multiple chunks", () => {
    const text = ("La factura incluye importes y conceptos detallados. ".repeat(60)).trim();
    const chunks = chunkText(text, { chunkSize: 800, overlap: 150 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(800);
  });

  it("creates overlap between consecutive chunks", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} with some padding text to grow length. `).join("");
    const chunks = chunkText(text, { chunkSize: 800, overlap: 150 });
    expect(chunks.length).toBeGreaterThan(1);
    // the tail of chunk 0 and the head of chunk 1 share content
    const tail = chunks[0].content.slice(-100);
    const head = chunks[1].content.slice(0, 200);
    const shared = tail.slice(50).slice(0, 30);
    expect(head).toContain(shared.slice(0, 20));
  });

  it("is deterministic", () => {
    const text = "Palabra ".repeat(400);
    expect(chunkText(text)).toEqual(chunkText(text));
  });
});

describe("chunkPages", () => {
  it("attributes chunks to their source page", () => {
    const pages = [
      { page: 1, text: "Texto de la primera página. ".repeat(60).trim() },
      { page: 2, text: "Texto de la segunda página. ".repeat(60).trim() },
    ];
    const chunks = chunkPages(pages);
    const pagesInChunks = chunks.map((c) => c.page);
    expect(pagesInChunks).toContain(1);
    expect(pagesInChunks).toContain(2);
    expect(chunks.some((c) => c.page === 1 && c.content.includes("primera"))).toBe(true);
    expect(chunks.some((c) => c.page === 2 && c.content.includes("segunda"))).toBe(true);
  });
});
