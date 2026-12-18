"use client";

export default function ExportButtons({ documentId, disabled }: { documentId: string; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(["csv", "json", "xlsx"] as const).map((fmt) => (
        <a
          key={fmt}
          href={`/api/documents/${documentId}/export?format=${fmt}`}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
            disabled
              ? "pointer-events-none border-slate-200 bg-slate-50 text-slate-400"
              : "border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700"
          }`}
          aria-disabled={disabled}
        >
          Exportar {fmt.toUpperCase()}
        </a>
      ))}
    </div>
  );
}
