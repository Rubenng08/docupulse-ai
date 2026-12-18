"use client";

import { useState, useRef, useCallback } from "react";

type Props = { onUploaded?: (docId: string) => void; onAnalyzed?: (docId: string) => void };

export default function UploadDropzone({ onUploaded, onAnalyzed }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      setError(null);
      setInfo(null);
      const file = files?.[0];
      if (!file) return;

      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/documents", { method: "POST", body: fd });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error?.message ?? `Error HTTP ${res.status}`);
        }
        const { document } = (await res.json()) as { document: { id: string; filename: string } };
        onUploaded?.(document.id);
        setInfo(`Subido: ${document.filename}. Analizando…`);
        setUploading(false);

        // kick off analysis immediately
        setAnalyzing(true);
        const ares = await fetch(`/api/documents/${document.id}/analyze`, { method: "POST" });
        if (!ares.ok) {
          const body = await ares.json().catch(() => null);
          throw new Error(body?.error?.message ?? `Error HTTP ${ares.status}`);
        }
        setInfo(`Análisis completado: ${document.filename}`);
        onAnalyzed?.(document.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error inesperado al subir el archivo.");
      } finally {
        setUploading(false);
        setAnalyzing(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [onUploaded, onAnalyzed]
  );

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Zona para subir PDF. Arrastra un archivo o pulsa para seleccionar."
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? "border-brand-600 bg-brand-50" : "border-slate-300 bg-white hover:border-brand-500"
        }`}
      >
        <svg className="h-8 w-8 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 16.5V6m0 0l-3.5 3.5M12 6l3.5 3.5M4 19.5h16" />
        </svg>
        {uploading ? (
          <p className="text-sm font-medium text-slate-700">Subiendo archivo…</p>
        ) : analyzing ? (
          <p className="text-sm font-medium text-slate-700">Analizando documento con IA…</p>
        ) : (
          <>
            <p className="text-sm font-medium text-slate-700">
              Arrastra un PDF aquí o <span className="text-brand-700 underline">selecciona un archivo</span>
            </p>
            <p className="text-xs text-slate-500">Máximo 10 MB · facturas o documentos generales</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {info && !error && (
        <p className="mt-2 flex items-center gap-2 text-sm text-brand-700" role="status">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-brand-500" aria-hidden="true" />
          {info}
        </p>
      )}
      {error && (
        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          <strong className="font-semibold">Error:</strong> {error}
        </div>
      )}
    </div>
  );
}
