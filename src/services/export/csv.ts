import { ExtractedData } from "@/schemas/invoice";

/**
 * CSV generator with proper escaping (RFC 4180):
 * - quote fields containing comma, quote, newline
 * - double internal quotes
 */

export function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = typeof value === "number" ? String(value) : value;
  if (/[",\n\r;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvEscape).join(",");
}

function flattenInvoice(data: ExtractedData & { tipo: "INVOICE" }): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Campo", "Valor"],
    ["Tipo", "Factura"],
    ["Emisor", data.emisor],
    ["NIF/CIF", data.nif_cif],
    ["Receptor", data.receptor],
    ["Número de factura", data.numero_factura],
    ["Fecha de emisión", data.fecha_emision],
    ["Fecha de vencimiento", data.fecha_vencimiento ?? ""],
    ["Base imponible", data.base_imponible],
    ["IVA", data.impuestos.iva ?? ""],
    ["IRPF", data.impuestos.irpf ?? ""],
    ["Importe total", data.importe_total],
    ["Moneda", data.moneda],
    ["Nivel de confianza", data.nivel_confianza],
    [],
    ["Línea", "Concepto", "Cantidad", "Precio unitario", "Total"],
  ];
  data.lineas_detalle.forEach((l, i) => {
    rows.push([String(i + 1), l.concepto, l.cantidad, l.precio_unitario, l.total]);
  });
  return rows;
}

function flattenGeneric(data: ExtractedData & { tipo: "GENERIC" }): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Campo", "Valor"],
    ["Tipo", "Documento"],
    ["Resumen ejecutivo", data.resumen_ejecutivo],
    ["Nivel de confianza", data.nivel_confianza],
    [],
    ["Entidades clave"],
  ];
  data.entidades_clave.forEach((e) => rows.push([e]));
  rows.push([]);
  rows.push(["Fechas importantes"]);
  data.fechas_importantes.forEach((f) => rows.push([f.fecha, f.descripcion]));
  rows.push([]);
  rows.push(["Puntos de acción"]);
  data.puntos_accion.forEach((p) => rows.push([p]));
  return rows;
}

export function extractedDataToCsv(data: ExtractedData): string {
  const rows = data.tipo === "INVOICE" ? flattenInvoice(data) : flattenGeneric(data);
  // Excel-friendly: BOM + CRLF
  return "\uFEFF" + rows.map(csvRow).join("\r\n");
}
