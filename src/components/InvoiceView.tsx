"use client";

import { formatMoney } from "@/lib/client";
import type { InvoiceData } from "@/schemas/invoice";

export default function InvoiceView({ data }: { data: InvoiceData }) {
  const rows = [
    ["Emisor", data.emisor],
    ["NIF/CIF", data.nif_cif],
    ["Receptor", data.receptor],
    ["Nº factura", data.numero_factura],
    ["Fecha de emisión", data.fecha_emision],
    ["Fecha de vencimiento", data.fecha_vencimiento ?? "—"],
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Datos de la factura</h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="text-sm">
              <dt className="text-slate-500">{k}</dt>
              <dd className="font-medium text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t pt-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-slate-500">Base imponible</p>
            <p className="font-medium">{formatMoney(data.base_imponible, data.moneda)}</p>
          </div>
          <div>
            <p className="text-slate-500">IVA</p>
            <p className="font-medium">{data.impuestos.iva !== null ? formatMoney(data.impuestos.iva, data.moneda) : "—"}</p>
          </div>
          <div>
            <p className="text-slate-500">IRPF</p>
            <p className="font-medium">{data.impuestos.irpf !== null ? formatMoney(data.impuestos.irpf, data.moneda) : "—"}</p>
          </div>
          <div>
            <p className="text-slate-500">Total</p>
            <p className="font-bold text-brand-700">{formatMoney(data.importe_total, data.moneda)}</p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <h3 className="border-b px-4 py-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Líneas de detalle
        </h3>
        <div className="max-h-64 overflow-y-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Concepto</th>
                <th className="px-4 py-2 text-right">Cantidad</th>
                <th className="px-4 py-2 text-right">P. unitario</th>
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.lineas_detalle.map((l, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="px-4 py-2">{l.concepto}</td>
                  <td className="px-4 py-2 text-right">{l.cantidad}</td>
                  <td className="px-4 py-2 text-right">{formatMoney(l.precio_unitario, data.moneda)}</td>
                  <td className="px-4 py-2 text-right font-medium">{formatMoney(l.total, data.moneda)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
