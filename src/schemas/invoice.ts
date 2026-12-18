import { z } from "zod";
import { genericDocSchema } from "./genericDoc";

const money = z.preprocess((v) => {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    // strip currency symbols, thousands separators (es + en), spaces
    let s = v.replace(/[€$£\s]/g, "").replace(/[a-zA-Z]/g, "");
    if (s.includes(",") && s.includes(".")) {
      s = s.lastIndexOf(",") > s.lastIndexOf(".")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
    } else if (s.includes(",")) {
      const parts = s.split(",");
      s = parts[parts.length - 1].length === 2
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, ".");
    }
    const n = parseFloat(s);
    return Number.isNaN(n) ? undefined : n;
  }
  return v;
}, z.number().finite());

const optionalMoney = z
  .union([money, z.literal(null), z.undefined()])
  .transform((v) => (typeof v === "number" ? v : null));

export const invoiceLineSchema = z.object({
  concepto: z.string().min(1),
  cantidad: money,
  precio_unitario: money,
  total: money,
});

export const taxSchema = z.object({
  iva: optionalMoney,
  irpf: optionalMoney,
});

export const invoiceSchema = z.object({
  tipo: z.literal("INVOICE"),
  emisor: z.string().min(1),
  nif_cif: z.string().min(1),
  receptor: z.string().min(1),
  numero_factura: z.string().min(1),
  fecha_emision: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha_emision must be YYYY-MM-DD"),
  fecha_vencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha_vencimiento must be YYYY-MM-DD").nullable(),
  base_imponible: money,
  impuestos: taxSchema,
  importe_total: money,
  moneda: z.string().min(3).max(3),
  lineas_detalle: z.array(invoiceLineSchema).min(1),
  nivel_confianza: z.number().min(0).max(1),
});

export type InvoiceLine = z.infer<typeof invoiceLineSchema>;
export type InvoiceData = z.infer<typeof invoiceSchema>;

/** Union of both possible extraction results. */
export const extractedDataSchema = z.discriminatedUnion("tipo", [invoiceSchema, genericDocSchema]);
export type ExtractedData = z.infer<typeof extractedDataSchema>;
export { genericDocSchema };
