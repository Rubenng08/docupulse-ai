"use client";

import type { GenericDocData } from "@/schemas/genericDoc";

export default function DocSummaryView({ data }: { data: GenericDocData }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Resumen ejecutivo</h3>
        <p className="text-sm leading-relaxed text-slate-800">{data.resumen_ejecutivo}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Entidades clave</h3>
        <div className="flex flex-wrap gap-2">
          {data.entidades_clave.map((e) => (
            <span key={e} className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-800">
              {e}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Fechas importantes</h3>
        {data.fechas_importantes.length === 0 ? (
          <p className="text-sm text-slate-500">No se detectaron fechas relevantes.</p>
        ) : (
          <ul className="space-y-2">
            {data.fechas_importantes.map((f, i) => (
              <li key={i} className="flex items-baseline gap-3 text-sm">
                <span className="font-mono font-semibold text-brand-700">{f.fecha}</span>
                <span className="text-slate-700">{f.descripcion}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Puntos de acción</h3>
        {data.puntos_accion.length === 0 ? (
          <p className="text-sm text-slate-500">No se detectaron acciones pendientes.</p>
        ) : (
          <ul className="list-inside list-disc space-y-1 text-sm text-slate-800">
            {data.puntos_accion.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
