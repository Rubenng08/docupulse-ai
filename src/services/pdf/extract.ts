import { AppError } from "@/lib/errors";
import { extractTextPages } from "./pdf-parse-loader";

export type PdfExtraction = {
  text: string;
  pages: { page: number; text: string }[];
  charCount: number;
};

/** High-level entry: extracts text from a PDF buffer with friendly error mapping. */
export async function extractPdf(buffer: Buffer): Promise<PdfExtraction> {
  const pages = await extractTextPages(buffer);
  const text = pages.map((p) => p.text).join("\n\n").trim();
  if (!text || text.length < 20) {
    throw new AppError("SCANNED_PDF");
  }
  return { text, pages, charCount: text.length };
}
