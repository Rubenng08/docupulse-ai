"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import InvoiceView from "@/components/InvoiceView";
import DocSummaryView from "@/components/DocSummaryView";
import ChatPanel from "@/components/ChatPanel";
import ExportButtons from "@/components/ExportButtons";
import StatusBadge, { TypeBadge } from "@/components/StatusBadge";
import ErrorAlert from "@/components/ErrorAlert";
import { AnalyzeSpinner, SkeletonCard, ConfidenceBar } from "@/components/LoadingStates";
import { formatBytes, formatDate, fetchJson } from "@/lib/client";
import { extractedDataSchema, type ExtractedData } from "@/schemas/invoice";

type DocDetail = {
  id: string;
  filename: string;
  sizeBytes: number;
  status: string;
  docType: string | null;
  errorMessage: string | null;
  createdAt: string;
  extractedData: { dataJson: string; nivelConfianza: number; provider: string } | null;
  chunks: { id: string; index: number; content: string; page: number | null }[];
  messages: { id: string; role: string; content: string; citations: string; createdAt: string }[];
};

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [doc, setDoc] = useState<DocDetail | null>(null);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchJson<{ document: DocDetail }>(`/api/documents/${id}`);
      setDoc(data.document);
      setError(null);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 404) setNotFound(true);
      setError({ message: e.message });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (doc?.status !== "ANALYZING") return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [doc?.status, load]);

  async function runAnalysis() {
    setAnalyzing(true);
    setError(null);
    try {
      await fetchJson(`/api/documents/${id}/analyze`, { method: "POST" });
      await load();
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : "Error durante el análisis" });
      await load();
    } finally {
      setAnalyzing(false);
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <h1 className="text-xl font-bold">Documento no encontrado</h1>
        <p className="text-sm text-slate-600">El documento que buscas no existe o fue eliminado.</p>
        <a href="/" className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          Volver al panel
        </a>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="space-y-4">
        <SkeletonCard lines={5} />
        <SkeletonCard lines={8} />
      </div>
    );
  }

  let parsed: ExtractedData | null = null;
  if (doc.extractedData) {
    const res = extractedDataSchema.safeParse(JSON.parse(doc.extractedData.dataJson));
    if (res.success) parsed = res.data;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <a href="/" className="text-sm text-slate-500 hover:text-slate-800" aria-label="Volver al panel">
          ← Volver
        </a>
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{doc.filename}</h1>
        <TypeBadge docType={doc.docType} />
        <StatusBadge status={doc.status} />
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <span className="text-slate-500">
          {formatBytes(doc.sizeBytes)} · subido el {formatDate(doc.createdAt)} · {doc.chunks.length} fragmentos
        </span>
        {doc.extractedData && (
          <span className="flex items-center gap-2 text-slate-500">
            Confianza: <ConfidenceBar value={doc.extractedData.nivelConfianza} /> · proveedor:{" "}
            <span className="font-medium text-slate-700">{doc.extractedData.provider}</span>
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {doc.status !== "ANALYZED" && (
            <button
              onClick={runAnalysis}
              disabled={analyzing}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {analyzing || doc.status === "ANALYZING" ? "Analizando…" : doc.status === "FAILED" ? "Reintentar análisis" : "Analizar"}
            </button>
          )}
          <ExportButtons documentId={doc.id} disabled={!doc.extractedData} />
        </div>
      </div>

      {(analyzing || doc.status === "ANALYZING") && <AnalyzeSpinner label="Extrayendo texto y consultando la IA…" />}

      {error && <ErrorAlert message={error.message} code={error.code} onRetry={doc.status === "FAILED" ? runAnalysis : undefined} />}
      {doc.errorMessage && doc.status === "FAILED" && !error && <ErrorAlert message={doc.errorMessage} />}

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-lg font-semibold">Datos extraídos</h2>
          {parsed ? (
            parsed.tipo === "INVOICE" ? (
              <InvoiceView data={parsed} />
            ) : (
              <DocSummaryView data={parsed} />
            )
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              {doc.status === "FAILED"
                ? "El análisis falló. Consulta el error anterior y reintenta."
                : "Este documento aún no se ha analizado. Pulsa «Analizar» para extraer sus datos."}
            </div>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">Asistente</h2>
          <ChatPanel
            documentId={doc.id}
            initialMessages={doc.messages}
            disabled={doc.chunks.length === 0}
          />
        </div>
      </div>
    </div>
  );
}
