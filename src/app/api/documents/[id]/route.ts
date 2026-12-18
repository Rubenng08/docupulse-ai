import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { unlink } from "fs/promises";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

type Ctx = { params: { id: string } };

/** GET /api/documents/[id] — full detail incl. extracted data, chunks, messages. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const id = ctx.params.id;
    const document = await db.document.findUnique({
      where: { id },
      include: {
        extractedData: true,
        chunks: { orderBy: { index: "asc" } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!document) throw new AppError("NOT_FOUND");
    return NextResponse.json({ document });
  } catch (err) {
    return errorResponse(err);
  }
}

/** DELETE /api/documents/[id] — remove record, chunks, messages and stored file. */
export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const id = ctx.params.id;
    const existing = await db.document.findUnique({ where: { id } });
    if (!existing) throw new AppError("NOT_FOUND");

    await db.document.delete({ where: { id } });
    await unlink(path.join(UPLOAD_DIR, `${id}.pdf`)).catch(() => undefined);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
