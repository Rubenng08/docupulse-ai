/**
 * Application error taxonomy.
 * Every error the user can encounter maps to a clear, friendly Spanish message
 * plus a machine-readable code for the frontend to react to.
 */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "FILE_TOO_LARGE"
  | "INVALID_FILE_TYPE"
  | "EMPTY_PDF"
  | "CORRUPT_PDF"
  | "SCANNED_PDF"
  | "NOT_FOUND"
  | "LLM_TIMEOUT"
  | "LLM_RATE_LIMIT"
  | "LLM_AUTH_ERROR"
  | "LLM_INVALID_RESPONSE"
  | "LLM_UNAVAILABLE"
  | "INTERNAL_ERROR";

const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "Datos de entrada no válidos.",
  FILE_TOO_LARGE: "El archivo supera el tamaño máximo permitido (10 MB).",
  INVALID_FILE_TYPE: "Tipo de archivo no válido. Solo se aceptan archivos PDF.",
  EMPTY_PDF: "El PDF no contiene texto extraíble. Puede ser un PDF vacío o una imagen escaneada.",
  CORRUPT_PDF: "El PDF parece corrupto o dañado y no se pudo leer.",
  SCANNED_PDF: "El PDF parece ser un documento escaneado sin texto. No se puede analizar sin OCR.",
  NOT_FOUND: "El documento solicitado no existe.",
  LLM_TIMEOUT: "El modelo de IA tardó demasiado en responder. Inténtalo de nuevo.",
  LLM_RATE_LIMIT: "Se ha alcanzado el límite de peticiones al proveedor de IA (429). Espera unos segundos e inténtalo de nuevo.",
  LLM_AUTH_ERROR: "La clave de API del proveedor de IA no es válida. Revisa la configuración.",
  LLM_INVALID_RESPONSE: "La IA devolvió una respuesta no válida tras varios intentos. Inténtalo de nuevo.",
  LLM_UNAVAILABLE: "El proveedor de IA no está disponible en este momento. Inténtalo más tarde.",
  INTERNAL_ERROR: "Error interno inesperado. Inténtalo de nuevo.",
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, detail?: string, status?: number) {
    super(detail ?? MESSAGES[code]);
    this.name = "AppError";
    this.code = code;
    this.status = status ?? defaultStatus(code);
  }

  get userMessage(): string {
    return MESSAGES[this.code];
  }
}

function defaultStatus(code: ErrorCode): number {
  switch (code) {
    case "VALIDATION_ERROR":
    case "FILE_TOO_LARGE":
    case "INVALID_FILE_TYPE":
    case "EMPTY_PDF":
    case "CORRUPT_PDF":
    case "SCANNED_PDF":
      return 400;
    case "NOT_FOUND":
      return 404;
    case "LLM_RATE_LIMIT":
      return 429;
    case "LLM_TIMEOUT":
      return 504;
    case "LLM_AUTH_ERROR":
    case "LLM_UNAVAILABLE":
      return 502;
    case "LLM_INVALID_RESPONSE":
      return 502;
    default:
      return 500;
  }
}

/** Maps any thrown value (network errors etc.) into the AppError taxonomy. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const message = err instanceof Error ? err.message : String(err);
  if (/timeout|abort/i.test(message)) return new AppError("LLM_TIMEOUT", message);
  if (/ECONNREFUSED|fetch failed|network/i.test(message)) return new AppError("LLM_UNAVAILABLE", message);
  return new AppError("INTERNAL_ERROR", message);
}
