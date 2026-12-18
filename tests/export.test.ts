import { describe, it, expect } from "vitest";
import { csvEscape, csvRow, extractedDataToCsv } from "@/services/export/csv";
import { generateXlsx, extractedDataToRows } from "@/services/export/xlsx";
import type { InvoiceData } from "@/schemas/invoice";

describe("csvEscape", () => {
  it("leaves simple values untouched", () => {
    expect(csvEscape("hola")).toBe("hola");
    expect(csvEscape(1210)).toBe("1210");
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
  });

  it("quotes values containing commas, quotes, semicolons or newlines", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('a"b')).toBe('"a""b"');
    expect(csvEscape("a;b")).toBe('"a;b"');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
  });
});

describe("csvRow", () => {
  it("joins cells with commas applying escaping", () => {
    expect(csvRow(["a", "b,c", 3])).toBe('a,"b,c",3');
  });
});

describe("extractedDataToCsv", () => {
  const invoice: InvoiceData = {
    tipo: "INVOICE",
    emisor: "Nova, S.L.",
    nif_cif: "B12345678",
    receptor: "Cliente S.A.",
    numero_factura: "FA-1",
    fecha_emision: "2024-03-01",
    fecha_vencimiento: null,
    base_imponible: 1000,
    impuestos: { iva: 210, irpf: null },
    importe_total: 1210,
    moneda: "EUR",
    lineas_detalle: [{ concepto: 'Consultoría "senior"', cantidad: 2, precio_unitario: 500, total: 1000 }],
    nivel_confianza: 0.9,
  };

  it("includes BOM and CRLF (Excel-friendly)", () => {
    const csv = extractedDataToCsv(invoice);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.includes("\r\n")).toBe(true);
  });

  it("escapes commas inside the emisor name", () => {
    const csv = extractedDataToCsv(invoice);
    expect(csv).toContain('"Nova, S.L."');
  });

  it("escapes quotes inside line concepts", () => {
    const csv = extractedDataToCsv(invoice);
    expect(csv).toContain('"Consultoría ""senior"""');
  });
});

describe("xlsx (SpreadsheetML)", () => {
  it("generates valid workbook XML with escaped strings", () => {
    const xml = generateXlsx("Test", [["a", 1], ["<b>&", "x"]]);
    expect(xml).toContain("<Workbook");
    expect(xml).toContain("&lt;b&gt;&amp;");
    expect(xml).toContain('<Data ss:Type="Number">1</Data>');
  });

  it("sanitizes sheet names", () => {
    const xml = generateXlsx("bad:name?[x]/y", [["v"]]);
    expect(xml).not.toMatch(/bad:name/);
  });

  it("extractedDataToRows flattens invoices", () => {
    const rows = extractedDataToRows({ tipo: "INVOICE", emisor: "Nova", importe_total: 1210, nivel_confianza: 0.9 });
    expect(rows[0]).toEqual(["Campo", "Valor"]);
    expect(rows.flat()).toContain("Nova");
    expect(rows.flat()).toContain(1210);
  });
});
