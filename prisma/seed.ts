/**
 * Seed script: creates 3 sample documents with pre-filled extracted data,
 * chunks and chat messages so the dashboard works instantly after clone —
 * no real PDFs needed (documented in README).
 *
 * Run: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const invoiceData = {
  tipo: "INVOICE",
  emisor: "Servicios Técnicos Nova S.L.",
  nif_cif: "B87654321",
  receptor: "Importadora del Sur S.A.",
  numero_factura: "FA-2024-0412",
  fecha_emision: "2024-03-05",
  fecha_vencimiento: "2024-04-04",
  base_imponible: 2450.0,
  impuestos: { iva: 514.5, irpf: null },
  importe_total: 2964.5,
  moneda: "EUR",
  lineas_detalle: [
    { concepto: "Mantenimiento preventivo de servidores (trimestre)", cantidad: 3, precio_unitario: 600, total: 1800 },
    { concepto: "Actualización de firmware y licencias", cantidad: 1, precio_unitario: 650, total: 650 },
  ],
  nivel_confianza: 0.94,
};

const genericData = {
  tipo: "GENERIC",
  resumen_ejecutivo:
    "El documento es un contrato de prestación de servicios entre Servicios Técnicos Nova S.L. e Importadora del Sur S.A. Establece un alcance trimestral de mantenimiento, condiciones de pago a 30 días y una cláusula de renovación automática salvo denuncia con 15 días de antelación. La fecha de firma marca el inicio de la vigencia. Se recomienda revisar la cláusula de renovación antes de la fecha límite.",
  entidades_clave: ["Servicios Técnicos Nova S.L.", "Importadora del Sur S.A.", "Asesoría Fiscal Delgado"],
  fechas_importantes: [
    { fecha: "2024-03-01", descripcion: "Firma del contrato y inicio de vigencia" },
    { fecha: "2024-04-04", descripcion: "Vencimiento de la primera factura" },
    { fecha: "2024-08-15", descripcion: "Fecha límite para denunciar la renovación automática" },
  ],
  puntos_accion: [
    "Marcar el 2024-08-15 como fecha límite para revisar la renovación",
    "Confirmar los contactos de facturación de ambas partes",
    "Archivar el contrato firmado en el repositorio legal",
  ],
  nivel_confianza: 0.89,
};

const contractText =
  "El contrato se firma en Sevilla el 1 de marzo de 2024 entre Servicios Técnicos Nova S.L. e Importadora del Sur S.A. El plazo de vigencia es de doce meses desde la firma. El pago se realizará a treinta días desde la emisión de cada factura. La renovación será automática salvo denuncia escrita con quince días de antelación. La primera factura FA-2024-0412 vence el 4 de abril de 2024.";

const invoiceText =
  "Factura FA-2024-0412 emitida el 5 de marzo de 2024. Base imponible 2.450,00 EUR. IVA 21%: 514,50 EUR. Importe total: 2.964,50 EUR. Vencimiento 4 de abril de 2024. Mantenimiento preventivo de servidores. NIF del emisor B87654321.";


async function main() {
  console.log("Seeding database...");
  await db.chatMessage.deleteMany();
  await db.chunk.deleteMany();
  await db.extractedData.deleteMany();
  await db.document.deleteMany();

  // 1. Invoice — ANALYZED with full data
  const doc1 = await db.document.create({
    data: {
      filename: "factura-nova-2024-0412.pdf",
      sizeBytes: 84_112,
      status: "ANALYZED",
      docType: "INVOICE",
    },
  });
  await db.extractedData.create({
    data: {
      documentId: doc1.id,
      dataJson: JSON.stringify(invoiceData),
      nivelConfianza: invoiceData.nivel_confianza,
      provider: "mock",
    },
  });
  await db.chunk.createMany({
    data: [invoiceText.slice(0, 400), invoiceText.slice(200)].map((content, index) => ({
      documentId: doc1.id,
      index,
      content,
      page: 1,
    })),
  });
  await db.chatMessage.createMany({
    data: [
      {
        documentId: doc1.id,
        role: "user",
        content: "¿Cuál es el importe total de la factura?",
        citations: "[]",
      },
      {
        documentId: doc1.id,
        role: "assistant",
        content:
          "Según el documento, el importe total de la factura FA-2024-0412 es 2.964,50 EUR (base imponible 2.450,00 EUR + IVA 514,50 EUR).",
        citations: JSON.stringify([
          { chunkIndex: 0, page: 1, excerpt: invoiceText.slice(0, 160) },
        ]),
      },
    ],
  });

  // 2. Generic contract — ANALYZED
  const doc2 = await db.document.create({
    data: {
      filename: "contrato-servicios-2024.pdf",
      sizeBytes: 61_930,
      status: "ANALYZED",
      docType: "GENERIC",
    },
  });
  await db.extractedData.create({
    data: {
      documentId: doc2.id,
      dataJson: JSON.stringify(genericData),
      nivelConfianza: genericData.nivel_confianza,
      provider: "mock",
    },
  });
  await db.chunk.createMany({
    data: [contractText].map((content, index) => ({ documentId: doc2.id, index, content, page: 1 })),
  });
  await db.chatMessage.create({
    data: {
      documentId: doc2.id,
      role: "user",
      content: "¿Cuándo vence la primera factura?",
      citations: "[]",
    },
  });
  await db.chatMessage.create({
    data: {
      documentId: doc2.id,
      role: "assistant",
      content: "Según el documento, la primera factura (FA-2024-0412) vence el 4 de abril de 2024.",
      citations: JSON.stringify([{ chunkIndex: 0, page: 1, excerpt: contractText.slice(0, 160) }]),
    },
  });

  // 3. A fresh uploaded document ready to be analyzed in the UI
  await db.document.create({
    data: {
      filename: "presupuesto-obra-reforma.pdf",
      sizeBytes: 45_201,
      status: "UPLOADED",
    },
  });

  const count = await db.document.count();
  console.log(`Seed complete: ${count} documents.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
