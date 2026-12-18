/** A single XLSX worksheet cell. */
type Cell = string | number | null;

/**
 * Minimal, dependency-free XLSX generator using SpreadsheetML 2003
 * (XML Spreadsheet format). Opens correctly in Excel, LibreOffice, and
 * Google Sheets. Avoids pulling in SheetJS (large install) for a simple need.
 */
export function generateXlsx(sheetName: string, rows: Cell[][]): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const safeName = esc(sheetName).replace(/[[\]:*?/\\]/g, "").slice(0, 31) || "Datos";

  const rowsXml = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          if (cell === null || cell === undefined || cell === "") return "";
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`;
          }
          return `<Cell><Data ss:Type="String">${esc(String(cell))}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${safeName}">
  <Table>${rowsXml}</Table>
 </Worksheet>
</Workbook>`;
}

/** Zod-parsed ExtractedData -> flat cell rows for the XLSX sheet. */
export function extractedDataToRows(data: unknown): Cell[][] {
  const d = data as {
    tipo: string;
    emisor?: string; nif_cif?: string; receptor?: string; numero_factura?: string;
    fecha_emision?: string; fecha_vencimiento?: string | null;
    base_imponible?: number; impuestos?: { iva?: number | null; irpf?: number | null };
    importe_total?: number; moneda?: string;
    lineas_detalle?: { concepto: string; cantidad: number; precio_unitario: number; total: number }[];
    resumen_ejecutivo?: string; entidades_clave?: string[];
    fechas_importantes?: { fecha: string; descripcion: string }[];
    puntos_accion?: string[];
    nivel_confianza: number;
  };

  if (d.tipo === "INVOICE") {
    const rows: Cell[][] = [
      ["Campo", "Valor"],
      ["Tipo", "Factura"],
      ["Emisor", d.emisor ?? ""],
      ["NIF/CIF", d.nif_cif ?? ""],
      ["Receptor", d.receptor ?? ""],
      ["Número de factura", d.numero_factura ?? ""],
      ["Fecha de emisión", d.fecha_emision ?? ""],
      ["Fecha de vencimiento", d.fecha_vencimiento ?? ""],
      ["Base imponible", d.base_imponible ?? null],
      ["IVA", d.impuestos?.iva ?? null],
      ["IRPF", d.impuestos?.irpf ?? null],
      ["Importe total", d.importe_total ?? null],
      ["Moneda", d.moneda ?? ""],
      ["Nivel de confianza", d.nivel_confianza],
      [],
      ["Línea", "Concepto", "Cantidad", "Precio unitario", "Total"],
    ];
    d.lineas_detalle?.forEach((l, i) => rows.push([i + 1, l.concepto, l.cantidad, l.precio_unitario, l.total]));
    return rows;
  }

  const rows: Cell[][] = [
    ["Campo", "Valor"],
    ["Tipo", "Documento"],
    ["Resumen ejecutivo", d.resumen_ejecutivo ?? ""],
    ["Nivel de confianza", d.nivel_confianza],
    [],
    ["Entidades clave"],
  ];
  d.entidades_clave?.forEach((e) => rows.push([e]));
  rows.push([]);
  rows.push(["Fecha", "Descripción"]);
  d.fechas_importantes?.forEach((f) => rows.push([f.fecha, f.descripcion]));
  rows.push([]);
  rows.push(["Puntos de acción"]);
  d.puntos_accion?.forEach((p) => rows.push([p]));
  return rows;
}
