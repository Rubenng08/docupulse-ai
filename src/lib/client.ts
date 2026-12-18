export type DocumentStatus = "UPLOADED" | "ANALYZING" | "ANALYZED" | "FAILED";
export type DocumentType = "INVOICE" | "GENERIC";

export type DocListItem = {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
  status: DocumentStatus;
  docType: DocumentType | null;
  errorMessage: string | null;
  createdAt: string;
  extractedData: { nivelConfianza: number; provider: string } | null;
  _count: { messages: number; chunks: number };
};

export type ApiErrorBody = { error?: { code?: string; message?: string; detail?: string } };

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let message = `Error HTTP ${res.status}`;
    try {
      const body = (await res.json()) as ApiErrorBody;
      if (body?.error?.message) message = body.error.message;
    } catch {
      /* keep default */
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" });
}

export function formatMoney(n: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency }).format(n);
}
