import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { chatRequestSchema } from "@/schemas/chat";
import { answerQuestion } from "@/services/rag/answer";
import type { IndexedChunk } from "@/services/rag/retrieval";

type Ctx = { params: { id: string } };

/** GET /api/documents/[id]/chat — chat history. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const id = ctx.params.id;
    const messages = await db.chatMessage.findMany({
      where: { documentId: id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ messages });
  } catch (err) {
    return errorResponse(err);
  }
}

/** POST /api/documents/[id]/chat — RAG question with citations. */
export async function POST(req: NextRequest, ctx: Ctx) {
  const id = ctx.params.id;
  try {
    const body = await req.json().catch(() => null);
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
    }

    const document = await db.document.findUnique({
      where: { id },
      include: { chunks: { orderBy: { index: "asc" } } },
    });
    if (!document) throw new AppError("NOT_FOUND");
    if (document.chunks.length === 0) {
      throw new AppError("VALIDATION_ERROR", "El documento aún no se ha analizado. Analízalo primero para poder chatear con él.");
    }

    const chunks: IndexedChunk[] = document.chunks.map((c) => ({
      index: c.index,
      content: c.content,
      page: c.page,
    }));

    await db.chatMessage.create({
      data: { documentId: id, role: "user", content: parsed.data.message, citations: "[]" },
    });

    const response = await answerQuestion(chunks, parsed.data.message);

    await db.chatMessage.create({
      data: {
        documentId: id,
        role: "assistant",
        content: response.answer,
        citations: JSON.stringify(response.citations),
      },
    });

    return NextResponse.json(response);
  } catch (err) {
    return errorResponse(err);
  }
}
