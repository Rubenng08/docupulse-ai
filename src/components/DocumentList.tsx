"use client";

import { useState } from "react";
import { formatBytes, formatDate, type DocListItem } from "@/lib/client";
import StatusBadge, { TypeBadge } from "./StatusBadge";

type Props = {
  documents: DocListItem[];
  onDelete: (id: string) => Promise<void>;
  onDeleteError?: string | null;
  typeFilter: string;
  statusFilter: string;
  onTypeFilter: (v: string) => void;
  onStatusFilter: (v: string) => void;
  deletingId?: string | null;
};

export default function DocumentList({
  documents,
  onDelete,
  onDeleteError,
  typeFilter,
  statusFilter,
  onTypeFilter,
  onStatusFilter,
  deletingId,
}: Props) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <section aria-label="Lista de documentos">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">Documentos ({documents.length})</h2>
        <select
          aria-label="Filtrar por tipo"
          value={typeFilter}
          onChange={(e) => onTypeFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
        >
          <option value="">Todos los tipos</option>
          <option value="INVOICE">Facturas</option>
          <option value="GENERIC">Documentos</option>
        </select>
        <select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(e) => onStatusFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="UPLOADED">Subido</option>
          <option value="ANALYZING">Analizando</option>
          <option value="ANALYZED">Analizado</option>
          <option value="FAILED">Error</option>
        </select>
      </div>

      {onDeleteError && (
        <p className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">
          {onDeleteError}
        </p>
      )}

      <div className="max-h-96 overflow-y-auto scrollbar-thin rounded-xl border border-slate-200 bg-white">
        {documents.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No hay documentos que coincidan con los filtros. Sube un PDF para empezar.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-3 p-4 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <a
                    href={`/documents/${doc.id}`}
                    className="block truncate font-medium text-slate-900 hover:text-brand-700"
                  >
                    {doc.filename}
                  </a>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatBytes(doc.sizeBytes)} · {formatDate(doc.createdAt)} · {doc._count.chunks} fragmentos ·{" "}
                    {doc._count.messages} mensajes
                  </p>
                </div>
                <TypeBadge docType={doc.docType} />
                <StatusBadge status={doc.status} />
                <div className="flex items-center gap-2">
                  {confirmId === doc.id ? (
                    <>
                      <button
                        onClick={() => {
                          setConfirmId(null);
                          onDelete(doc.id);
                        }}
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Confirmar borrado
                      </button>
                      <button
                        onClick={() => setConfirmId(null)}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setConfirmId(doc.id)}
                      disabled={deletingId === doc.id}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      aria-label={`Eliminar ${doc.filename}`}
                    >
                      {deletingId === doc.id ? "Borrando…" : "Eliminar"}
                    </button>
                  )}
                  <a
                    href={`/documents/${doc.id}`}
                    className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
                  >
                    Ver
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
