import type { ChatMessage } from "./client";
import type { ExtractedData } from "@/schemas/invoice";

/**
 * Prompt builders. Every prompt demands STRICT JSON only, no markdown fences,
 * and the schema shape is embedded so the model has a target to validate against.
 */

const JSON_RULES = `You are a document analysis engine. Respond with a SINGLE valid JSON object and NOTHING else.
Rules:
- No markdown, no code fences, no explanations before or after the JSON.
- Dates MUST be ISO format YYYY-MM-DD (use null if unknown, except fecha_emision).
- Numbers MUST be plain JSON numbers (no currency symbols, no thousands separators).
- moneda MUST be the 3-letter ISO currency code (e.g. EUR, USD).
- nivel_confianza is a float between 0 and 1 reflecting how certain the extraction is.
- Only use values actually present in the document text. Never invent data.`;

export function buildInvoicePrompt(docText: string, previousError?: string): ChatMessage[] {
  return [
    { role: "system", content: JSON_RULES },
    {
      role: "user",
      content: `Analyze this Spanish invoice text and extract the data with this exact JSON shape:
{"tipo":"INVOICE","emisor":"string","nif_cif":"string","receptor":"string","numero_factura":"string","fecha_emision":"YYYY-MM-DD","fecha_vencimiento":"YYYY-MM-DD|null","base_imponible":number,"impuestos":{"iva":number|null,"irpf":number|null},"importe_total":number,"moneda":"EUR","lineas_detalle":[{"concepto":"string","cantidad":number,"precio_unitario":number,"total":number}],"nivel_confianza":0.0-1.0}

${previousError ? `IMPORTANT: your previous response failed validation with this error:\n${previousError}\nFix it and respond again.\n` : ""}
Document text:
"""
${docText.slice(0, 12000)}
"""`,
    },
  ];
}

export function buildGenericPrompt(docText: string, previousError?: string): ChatMessage[] {
  return [
    { role: "system", content: JSON_RULES },
    {
      role: "user",
      content: `Analyze this document text (Spanish) and summarize it with this exact JSON shape:
{"tipo":"GENERIC","resumen_ejecutivo":"3-5 sentence summary in Spanish","entidades_clave":["person or company names"],"fechas_importantes":[{"fecha":"YYYY-MM-DD","descripcion":"what happens on that date"}],"puntos_accion":["actionable items"],"nivel_confianza":0.0-1.0}

${previousError ? `IMPORTANT: your previous response failed validation with this error:\n${previousError}\nFix it and respond again.\n` : ""}
Document text:
"""
${docText.slice(0, 12000)}
"""`,
    },
  ];
}

export function buildChatPrompt(question: string, contextChunks: string[]): ChatMessage[] {
  return [
    {
      role: "system",
      content: `Eres un asistente que responde preguntas SOLO con el contexto proporcionado.
Reglas:
- Responde en español.
- Usa ÚNICAMENTE la información del contexto. Si la respuesta no está en el contexto, responde exactamente: "No encuentro esa información en el documento."
- No inventes datos. Cita fragmentos de contexto cuando sea posible.`,
    },
    {
      role: "user",
      content: `Contexto del documento:
${contextChunks.map((c, i) => `[Fragmento ${i + 1}]\n${c}`).join("\n\n")}

Pregunta: ${question}`,
    },
  ];
}

/** Heuristic docType detection from raw text — used before calling the LLM. */
export function detectDocType(text: string): "INVOICE" | "GENERIC" {
  const t = text.toLowerCase();
  const signals = [
    /factura/,
    /\b(invoice|bill)\b/,
    /\b(nif|cif|nie)\b\s*[:.]?\s*[a-z]?-?\d{7,8}-?[a-z0-9]/,
    /\biva\b|\birpf\b|\bvat\b/,
    /base\s+imponible/,
    /importe\s+(total|liquido)/,
    /n[úu]mero\s+de\s+factura|\bfactura\s+n[ºu°.]/,
    /\b\d{1,3}(?:[.,]\d{3})*[.,]\d{2}\s*(?:€|eur)/,
  ];
  const hits = signals.filter((r) => r.test(t)).length;
  return hits >= 2 ? "INVOICE" : "GENERIC";
}

export function describeExpectedSchema(docType: ExtractedData["tipo"]): string {
  return docType === "INVOICE"
    ? "INVOICE: emisor, nif_cif, receptor, numero_factura, fecha_emision, fecha_vencimiento, base_imponible, impuestos{iva,irpf}, importe_total, moneda, lineas_detalle[], nivel_confianza"
    : "GENERIC: resumen_ejecutivo, entidades_clave[], fechas_importantes[], puntos_accion[], nivel_confianza";
}
