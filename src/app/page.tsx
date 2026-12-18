"use client";

import { useCallback, useEffect, useState } from "react";
import UploadDropzone from "@/components/UploadDropzone";
import DocumentList from "@/components/DocumentList";
import { AnalyzeSpinner, SkeletonCard } from "@/components/LoadingStates";
import { fetchJson, type DocListItem } from "@/lib/client";

export default function DashboardPage() {
  const [documents, setDocuments] = useState<DocListItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await fetchJson<{ documents: DocListItem[] }>("/api/documents");
      setDocuments(data.documents);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Error al cargar documentos");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while any document is ANALYZING
  useEffect(() => {
    if (!documents?.some((d) => d.status === "ANALYZING")) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [documents, load]);

  const handleDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      setDeleteError(null);
      try {
        const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error?.message ?? `Error HTTP ${res.status}`);
        }
        setDocuments((docs) => docs?.filter((d) => d.id !== id) ?? null);
      } catch (err) {
        setDeleteError(err instanceof Error ? err.message : "Error al eliminar el documento");
      } finally {
        setDeletingId(null);
      }
    },
    []
  );

  const filtered = (documents ?? []).filter(
    (d) => (!typeFilter || d.docType === typeFilter) && (!statusFilter || d.status === statusFilter)
  );

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold">Panel de documentos</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sube facturas o documentos PDF. DocuPulse extrae datos estructurados con validación estricta de esquema y te
          permite chatear con cada documento con citas verificables.
        </p>
      </section>

      <UploadDropzone
        onUploaded={() => load()}
        onAnalyzed={() => load()}
      />

      {loadError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      )}

      {documents === null && !loadError ? (
        <div className="space-y-3">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : (
        <>
          {documents?.some((d) => d.status === "ANALYZING") && (
            <div className="flex justify-center">
              <AnalyzeSpinner label="Analizando documento(s)…" />
            </div>
          )}
          <DocumentList
            documents={filtered}
            onDelete={handleDelete}
            onDeleteError={deleteError}
            typeFilter={typeFilter}
            statusFilter={statusFilter}
            onTypeFilter={setTypeFilter}
            onStatusFilter={setStatusFilter}
            deletingId={deletingId}
          />
        </>
      )}
    </div>
  );
}
