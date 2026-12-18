import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/api";
import { AppError, toAppError } from "@/lib/errors";
import { readFile } from "fs/promises";
import path from "path";
import { extractPdf } from "@/services/pdf/extract";
import { detectDocType, analyzeDocumentText } from "@/services/llm/analyze";
import { createLlmProvider } from "@/services/llm/client";
import { chunkPages } from "@/services/rag/chunking";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

type Ctx = { params: { id: string } };

/**
 * POST /api/documents/[id]/analyze
 * Pipeline: extract text -> detect docType -> LLM -> strict Zod parse (retry x2
 * feeding validation errors back) -> persist ExtractedData + Chunks.
 */
export async function POST(_req: Request, ctx: Ctx) {
  const id = ctx.params.id;
  let docType: "INVOICE" | "GENERIC" | null = null;
  try {
    const document = await db.document.findUnique({ where: { id } });
    if (!document) throw new AppError("NOT_FOUND");

    await db.document.update({ where: { id }, data: { status: "ANALYZING", errorMessage: null } });

    let buffer: Buffer;
    try {
      buffer = await readFile(path.join(UPLOAD_DIR, `${id}.pdf`));
    } catch {
      throw new AppError("NOT_FOUND", "El archivo PDF asociado ya no existe en el servidor.");
    }

    // 1. Extract text
    let extraction;
    try {
      extraction = await extractPdf(buffer);
    } catch (err) {
      const appErr = toAppError(err);
      await db.document.update({
        where: { id },
        data: { status: "FAILED", errorMessage: appErr.userMessage },
      });
      throw appErr;
    }

    // 2. Detect doc type + 3. LLM extraction with strict Zod validation & retries
    docType = detectDocType(extraction.text);
    const provider = createLlmProvider();

    let result;
    try {
      result = await analyzeDocumentText(provider, extraction.text, docType);
    } catch (err) {
      const appErr = toAppError(err);
      await db.document.update({
        where: { id },
        data: { status: "FAILED", errorMessage: appErr.userMessage, docType },
      });
      throw appErr;
    }

    // 4. Persist extracted data + chunks
    const chunks = chunkPages(extraction.pages);

    await db.$transaction([
      db.extractedData.upsert({
        where: { documentId: id },
        create: {
          documentId: id,
          dataJson: JSON.stringify(result.data),
          nivelConfianza: result.data.nivel_confianza,
          provider: result.provider,
        },
        update: {
          dataJson: JSON.stringify(result.data),
          nivelConfianza: result.data.nivel_confianza,
          provider: result.provider,
        },
      }),
      db.chunk.deleteMany({ where: { documentId: id } }),
      db.chunk.createMany({
        data: chunks.map((c) => ({
          documentId: id,
          index: c.index,
          content: c.content,
          page: c.page,
        })),
      }),
      db.document.update({
        where: { id },
        data: { status: "ANALYZED", docType: result.data.tipo, errorMessage: null },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      docType: result.data.tipo,
      nivelConfianza: result.data.nivel_confianza,
      provider: result.provider,
      chunks: chunks.length,
    });
  } catch (err) {
    // Make sure a crashed pipeline never leaves a stuck ANALYZING status
    await db.document.updateMany({
      where: { id, status: "ANALYZING" },
      data: { status: "FAILED", errorMessage: "Error inesperado durante el análisis." },
    });
    return errorResponse(err);
  }
}
