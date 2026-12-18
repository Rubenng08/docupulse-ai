import { describe, it, expect } from "vitest";
import {
  invoiceSchema,
  genericDocSchema,
  extractedDataSchema,
} from "@/schemas/invoice";

const validInvoice = {
  tipo: "INVOICE",
  emisor: "Servicios Nova S.L.",
  nif_cif: "B12345678",
  receptor: "Cliente Ejemplo S.A.",
  numero_factura: "FA-2024-001",
  fecha_emision: "2024-03-01",
  fecha_vencimiento: null,
  base_imponible: 1000,
  impuestos: { iva: 210, irpf: null },
  importe_total: 1210,
  moneda: "EUR",
  lineas_detalle: [{ concepto: "Consultoría", cantidad: 4, precio_unitario: 250, total: 1000 }],
  nivel_confianza: 0.95,
};

const validGeneric = {
  tipo: "GENERIC",
  resumen_ejecutivo: "Resumen del documento con suficientes caracteres.",
  entidades_clave: ["Empresa A", "Empresa B"],
  fechas_importantes: [{ fecha: "2024-05-10", descripcion: "Entrega" }],
  puntos_accion: ["Revisar cláusulas"],
  nivel_confianza: 0.9,
};

describe("invoiceSchema", () => {
  it("accepts a valid invoice", () => {
    expect(invoiceSchema.safeParse(validInvoice).success).toBe(true);
  });

  it("coerces Spanish-formatted money strings ('1.234,56 €')", () => {
    const res = invoiceSchema.safeParse({ ...validInvoice, importe_total: "1.210,00 €" });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.importe_total).toBeCloseTo(1210);
  });

  it("coerces plain strings ('1210.5')", () => {
    const res = invoiceSchema.safeParse({ ...validInvoice, base_imponible: "1000.5" });
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.base_imponible).toBe(1000.5);
  });

  it("rejects bad date formats", () => {
    const res = invoiceSchema.safeParse({ ...validInvoice, fecha_emision: "01/03/2024" });
    expect(res.success).toBe(false);
  });

  it("rejects nivel_confianza out of [0,1]", () => {
    expect(invoiceSchema.safeParse({ ...validInvoice, nivel_confianza: 1.5 }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...validInvoice, nivel_confianza: -0.1 }).success).toBe(false);
  });

  it("rejects empty lineas_detalle", () => {
    expect(invoiceSchema.safeParse({ ...validInvoice, lineas_detalle: [] }).success).toBe(false);
  });

  it("rejects a 2-letter currency", () => {
    expect(invoiceSchema.safeParse({ ...validInvoice, moneda: "EU" }).success).toBe(false);
  });
});

describe("genericDocSchema", () => {
  it("accepts a valid generic doc", () => {
    expect(genericDocSchema.safeParse(validGeneric).success).toBe(true);
  });

  it("rejects a too-short resumen", () => {
    expect(genericDocSchema.safeParse({ ...validGeneric, resumen_ejecutivo: "corto" }).success).toBe(false);
  });

  it("rejects empty entidades_clave", () => {
    expect(genericDocSchema.safeParse({ ...validGeneric, entidades_clave: [] }).success).toBe(false);
  });
});

describe("extractedDataSchema (discriminated union)", () => {
  it("routes invoices and generics correctly", () => {
    const a = extractedDataSchema.safeParse(validInvoice);
    const b = extractedDataSchema.safeParse(validGeneric);
    expect(a.success && a.data.tipo).toBe("INVOICE");
    expect(b.success && b.data.tipo).toBe("GENERIC");
  });

  it("rejects unknown tipo", () => {
    expect(extractedDataSchema.safeParse({ ...validGeneric, tipo: "OTHER" }).success).toBe(false);
  });
});
