import { z } from "zod";
import { extractedDataSchema, type ExtractedData } from "./invoice";

/** Shape the LLM must return (a JSON envelope) before we parse the inner payload. */
export const llmEnvelopeSchema = z.object({
  docType: z.enum(["INVOICE", "GENERIC"]),
  data: z.unknown(), // validated separately with extractedDataSchema after docType routing
});

export const analyzeRequestSchema = z.object({
  documentId: z.string().min(1),
});

/** Chat request validation. */
export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, "La pregunta no puede estar vacía").max(2000),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Citation structure returned with every chat answer. */
export const citationSchema = z.object({
  chunkIndex: z.number().int().min(0),
  page: z.number().int().min(1).nullable(),
  excerpt: z.string(),
});

export type Citation = z.infer<typeof citationSchema>;

export const chatResponseSchema = z.object({
  answer: z.string(),
  citations: z.array(citationSchema),
  found: z.boolean(),
});

export type ChatResponse = z.infer<typeof chatResponseSchema>;

export { extractedDataSchema };
export type { ExtractedData };
