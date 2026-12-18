"use client";

type Props = {
  message: string;
  code?: string;
  onRetry?: () => void;
};

const HINTS: Record<string, string> = {
  LLM_RATE_LIMIT: "El proveedor de IA está limitando las peticiones (429). Espera unos segundos.",
  LLM_TIMEOUT: "Tiempo de espera agotado. Vuelve a intentarlo.",
  LLM_AUTH_ERROR: "Revisa la variable LLM_API_KEY en tu .env.",
  INVALID_FILE_TYPE: "Solo se aceptan PDFs reales (se comprueban los bytes mágicos %PDF-).",
  SCANNED_PDF: "El PDF no contiene texto (probablemente escaneado). Se necesita OCR, no incluido.",
};

export default function ErrorAlert({ message, code, onRetry }: Props) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
      <svg className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.7 7.3a1 1 0 011.4 0L10 7.4l-.1-.1a1 1 0 011.4 1.4l-.1.1.1.1a1 1 0 01-1.4 1.4L10 10.4l-.1.1a1 1 0 01-1.4-1.4l.1-.1-.1-.1a1 1 0 010-1.6z" clipRule="evenodd" />
      </svg>
      <div className="flex-1">
        <p className="font-medium">{message}</p>
        {code && HINTS[code] && <p className="mt-1 text-red-600">{HINTS[code]}</p>}
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}
