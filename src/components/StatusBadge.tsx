export default function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    UPLOADED: "bg-slate-100 text-slate-700",
    ANALYZING: "bg-amber-100 text-amber-800",
    ANALYZED: "bg-brand-100 text-brand-800",
    FAILED: "bg-red-100 text-red-700",
  };
  const labels: Record<string, string> = {
    UPLOADED: "Subido",
    ANALYZING: "Analizando",
    ANALYZED: "Analizado",
    FAILED: "Error",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${map[status] ?? "bg-slate-100 text-slate-700"}`}
      data-status={status}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function TypeBadge({ docType }: { docType: string | null }) {
  if (!docType) return <span className="text-xs text-slate-400">—</span>;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        docType === "INVOICE" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"
      }`}
    >
      {docType === "INVOICE" ? "Factura" : "Documento"}
    </span>
  );
}
