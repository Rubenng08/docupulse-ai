import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { extractedDataToCsv } from "@/services/export/csv";
import { generateXlsx, extractedDataToRows } from "@/services/export/xlsx";
import { extractedDataSchema } from "@/schemas/invoice";

type Ctx = { params: { id: string } };

/**
 * GET /api/documents/[id]/export?format=csv|json|xlsx
 * Data is re-validated with Zod before export — never export unvalidated JSON.
 */
export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const id = ctx.params.id;
    const format = (new URL(req.url).searchParams.get("format") ?? "json").toLowerCase();
    if (!["csv", "json", "xlsx"].includes(format)) {
      throw new AppError("VALIDATION_ERROR", "Formato no soportado. Usa csv, json o xlsx.");
    }

    const doc = await db.document.findUnique({
      where: { id },
      include: { extractedData: true },
    });
    if (!doc) throw new AppError("NOT_FOUND");
    if (!doc.extractedData) {
      throw new AppError("VALIDATION_ERROR", "El documento no tiene datos extraídos todavía. Analízalo primero.");
    }

    const validated = extractedDataSchema.safeParse(JSON.parse(doc.extractedData.dataJson));
    if (!validated.success) {
      throw new AppError("LLM_INVALID_RESPONSE", "Los datos almacenados no superan la validación.");
    }
    const data = validated.data;
    const base = doc.filename.replace(/\.pdf$/i, "");

    if (format === "json") {
      return new NextResponse(JSON.stringify(data, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.json"`,
        },
      });
    }
    if (format === "csv") {
      return new NextResponse(extractedDataToCsv(data), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.csv"`,
        },
      });
    }
    // xlsx (SpreadsheetML)
    const xml = generateXlsx(base.slice(0, 31) || "Datos", extractedDataToRows(data));
    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/vnd.ms-excel",
        "Content-Disposition": `attachment; filename="${base}.xls"`,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
