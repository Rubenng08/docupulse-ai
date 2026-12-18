import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env, MAX_UPLOAD_BYTES } from "@/lib/env";
import { errorResponse } from "@/lib/api";
import { validatePdfUpload } from "@/services/pdf/validate";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { AppError } from "@/lib/errors";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

/** GET /api/documents — list with optional ?type=INVOICE|GENERIC&status=...&q= */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const status = searchParams.get("status");

    const where: Record<string, string> = {};
    if (type === "INVOICE" || type === "GENERIC") where.docType = type;
    if (["UPLOADED", "ANALYZING", "ANALYZED", "FAILED"].includes(status ?? "")) where.status = status as string;

    const documents = await db.document.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { extractedData: { select: { nivelConfianza: true, provider: true } }, _count: { select: { messages: true, chunks: true } } },
    });
    return NextResponse.json({ documents });
  } catch (err) {
    return errorResponse(err);
  }
}

/** POST /api/documents — multipart upload: validate, sanitize, store file + record. */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Falta el archivo en la petición (campo 'file').");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validatePdfUpload(buffer, file.name, file.type, MAX_UPLOAD_BYTES);
    if (!validation.ok) {
      throw new AppError(validation.code, validation.message);
    }

    // uploads/<id>.pdf — the DB id is the single source of truth for the filename
    await mkdir(UPLOAD_DIR, { recursive: true });

    const doc = await db.document.create({
      data: {
        filename: validation.filename,
        sizeBytes: buffer.length,
        mimeType: "application/pdf",
        status: "UPLOADED",
      },
    });

    await writeFile(path.join(UPLOAD_DIR, `${doc.id}.pdf`), buffer);
    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
