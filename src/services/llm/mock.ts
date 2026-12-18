import type { ChatMessage, LlmCallResult, LlmProvider } from "./client";

/**
 * Deterministic mock LLM provider.
 * - Zero API cost; used when LLM_API_KEY is missing or LLM_MODE != "live".
 * - Returns realistic, schema-valid JSON for both invoice and generic docs.
 * - Fully deterministic: the same prompt always yields the same output
 *   (seeded by a stable hash of the prompt), which makes tests reproducible.
 */

function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isInvoicePrompt(prompt: string): boolean {
  return /"tipo":"INVOICE"/.test(prompt) || /numero_factura/.test(prompt);
}

export class MockLlmProvider implements LlmProvider {
  readonly name = "mock" as const;

  async complete(messages: ChatMessage[]): Promise<LlmCallResult> {
    const prompt = messages.map((m) => m.content).join("\n");
    const seed = stableHash(prompt);
    const started = Date.now();
    const content = isInvoicePrompt(prompt) ? this.invoiceJson(seed) : this.genericJson(seed);
    return {
      content,
      attempts: 1,
      provider: "mock",
      latencyMs: Date.now() - started,
    };
  }

  private invoiceJson(seed: number): string {
    const base = 1200 + (seed % 8000);
    const ivaRate = seed % 2 === 0 ? 0.21 : 0.1;
    const baseImponible = Math.round(base * 100) / 100;
    const iva = Math.round(baseImponible * ivaRate * 100) / 100;
    const total = Math.round((baseImponible + iva) * 100) / 100;
    const unit = Math.round((baseImponible / 4) * 100) / 100;
    const qty = 4;
    const year = 2024 + (seed % 2);
    const month = String((seed % 12) + 1).padStart(2, "0");
    const day = String((seed % 27) + 1).padStart(2, "0");
    return JSON.stringify({
      tipo: "INVOICE",
      emisor: "Servicios Técnicos Nova S.L.",
      nif_cif: `B${String(88000000 + (seed % 999999)).slice(0, 8)}`,
      receptor: "Cliente Ejemplo S.A.",
      numero_factura: `FA-${year}${month}-${String(100 + (seed % 800)).slice(0, 4)}`,
      fecha_emision: `${year}-${month}-${day}`,
      fecha_vencimiento: null,
      base_imponible: baseImponible,
      impuestos: { iva, irpf: null },
      importe_total: total,
      moneda: "EUR",
      lineas_detalle: [
        {
          concepto: "Consultoría técnica e implantación",
          cantidad: qty,
          precio_unitario: unit,
          total: Math.round(unit * qty * 100) / 100,
        },
      ],
      nivel_confianza: 0.92,
    });
  }

  private genericJson(seed: number): string {
    const year = 2024 + (seed % 2);
    const month = String((seed % 12) + 1).padStart(2, "0");
    const day = String((seed % 27) + 1).padStart(2, "0");
    return JSON.stringify({
      tipo: "GENERIC",
      resumen_ejecutivo:
        "El documento recoge un acuerdo entre las partes firmantes sobre el alcance y condiciones de un proyecto. Se establecen plazos de entrega, condiciones económicas y responsabilidades de cada parte. La fecha de firma marca el inicio de la vigencia del acuerdo. Se recomienda revisar las cláusulas de renovación antes de la fecha límite.",
      entidades_clave: ["Servicios Técnicos Nova S.L.", "Cliente Ejemplo S.A.", "Notaría Central"],
      fechas_importantes: [
        { fecha: `${year}-${month}-${day}`, descripcion: "Fecha de firma del documento" },
        { fecha: `${year}-${String(((seed % 11) + 2)).padStart(2, "0")}-15`, descripcion: "Fecha límite de entrega" },
      ],
      puntos_accion: [
        "Revisar las cláusulas de renovación antes de la fecha límite",
        "Confirmar el contacto designado por cada parte",
        "Enviar la documentación firmada al archivo",
      ],
      nivel_confianza: 0.88,
    });
  }
}

/** Deterministic mock answer for RAG chat, built from the retrieved chunks. */
export function mockChatAnswer(question: string, chunks: { index: number; page: number | null; content: string }[]): {
  answer: string;
  citations: { chunkIndex: number; page: number | null; excerpt: string }[];
  found: boolean;
} {
  const q = question.toLowerCase();
  const scored = chunks
    .map((c) => {
      const overlap = c.content
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3 && q.includes(w));
      return { c, score: overlap.length };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best || best.score === 0) {
    return {
      answer: "No encuentro esa información en el documento.",
      citations: [],
      found: false,
    };
  }
  const top = scored.filter((s) => s.score > 0).slice(0, 2);
  const excerpt = best.c.content.slice(0, 160).trim();
  return {
    answer: `Según el documento (fragmento ${best.c.index + 1}): ${excerpt}…`,
    citations: top.map((s) => ({
      chunkIndex: s.c.index,
      page: s.c.page,
      excerpt: s.c.content.slice(0, 160).trim(),
    })),
    found: true,
  };
}
