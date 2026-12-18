/**
 * PDF upload validation and filename sanitization.
 * Pure functions, fully unit-testable without filesystem access.
 */

/** Magic bytes: every valid PDF starts with "%PDF-" (possibly preceded by junk). */
export function isPdfMagicBytes(buffer: Uint8Array): boolean {
  if (buffer.length < 5) return false;
  // Search the first 1KB for the %PDF- signature (some generators add a BOM/junk header)
  const limit = Math.min(buffer.length - 5, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      buffer[i] === 0x25 && // %
      buffer[i + 1] === 0x50 && // P
      buffer[i + 2] === 0x44 && // D
      buffer[i + 3] === 0x46 && // F
      buffer[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

/** True if the client's claimed MIME type is a PDF or missing/octet-stream (we trust magic bytes anyway). */
export function isPlausiblePdfMime(mimeType: string | null | undefined): boolean {
  if (!mimeType) return true;
  const mt = mimeType.toLowerCase();
  return mt === "application/pdf" || mt === "application/octet-stream" || mt === "";
}

/**
 * Sanitizes a filename: strips path components, dangerous chars, control
 * characters, limits length, and guarantees a .pdf extension.
 */
export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? "document.pdf";
  const cleaned = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^[.]+/, "")
    .slice(0, 180);
  const withExt = cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned || "document"}.pdf`;
  const stem = withExt.replace(/\.pdf$/i, "");
  if (stem === "" || /^[_.\s]+$/.test(stem)) return "document.pdf";
  return withExt;
}

export type PdfValidationResult =
  | { ok: true; filename: string; buffer: Buffer }
  | { ok: false; code: "INVALID_FILE_TYPE" | "FILE_TOO_LARGE" | "EMPTY_PDF"; message: string };

/** Validates an uploaded file (size, magic bytes) and returns sanitized metadata. */
export function validatePdfUpload(
  buffer: Buffer,
  originalName: string,
  clientMime: string | null,
  maxBytes: number
): PdfValidationResult {
  if (buffer.length === 0) {
    return { ok: false, code: "EMPTY_PDF", message: "El archivo está vacío." };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: `El archivo supera el tamaño máximo permitido (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }
  if (!isPlausiblePdfMime(clientMime) || !isPdfMagicBytes(buffer)) {
    return {
      ok: false,
      code: "INVALID_FILE_TYPE",
      message: "Tipo de archivo no válido. Solo se aceptan archivos PDF reales.",
    };
  }
  return { ok: true, filename: sanitizeFilename(originalName), buffer };
}
