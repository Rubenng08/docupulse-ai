import { AppError } from "@/lib/errors";

/**
 * pdf-parse types are incomplete/absent, so we declare the minimal surface we use.
 * IMPORTANT: we import `pdf-parse/lib/pdf-parse.js` (not the package root) because
 * the root index.js contains debug code that tries to read a test file when
 * executed as the main module — a well-known quirk of pdf-parse 1.1.1.
 */
type PdfParseResult = {
  text: string;
  // pdf-parse returns per-page render info only in verbose mode; we rely on
  // a page-splitting fallback below for page numbers.
  numpages: number;
};

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParseFn = require("pdf-parse/lib/pdf-parse.js") as (b: Buffer) => Promise<PdfParseResult>;

export type PageText = { page: number; text: string };

/** Raw text via pdf-parse; page boundaries recovered heuristically via form-feed chars. */
export async function extractTextPages(buffer: Buffer): Promise<PageText[]> {
  let raw: string;
  try {
    const result = await pdfParseFn(buffer);
    raw = result.text ?? "";
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/password|encrypted/i.test(message)) {
      throw new AppError("CORRUPT_PDF", "El PDF está protegido con contraseña.");
    }
    throw new AppError("CORRUPT_PDF", message);
  }

  // pdf-parse joins pages; form feeds (\f) commonly mark page breaks.
  const parts = raw.split(/\f/).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) {
    // Fallback: single chunk, page 1
    const text = raw.trim();
    return text ? [{ page: 1, text }] : [];
  }
  return parts.map((text, i) => ({ page: i + 1, text }));
}
