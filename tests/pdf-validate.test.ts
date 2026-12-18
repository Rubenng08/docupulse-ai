import { describe, it, expect } from "vitest";
import { isPdfMagicBytes, sanitizeFilename, validatePdfUpload } from "@/services/pdf/validate";

const PDF_HEADER = Buffer.from("%PDF-1.4\n%âãÏÓ\n...\n%%EOF");
const PNG_HEADER = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100)]);

describe("isPdfMagicBytes", () => {
  it("accepts a real PDF header", () => {
    expect(isPdfMagicBytes(PDF_HEADER)).toBe(true);
  });

  it("accepts PDFs with junk bytes before the %PDF- signature", () => {
    const junk = Buffer.concat([Buffer.from("BINARYJUNK\x00\x01\x02"), PDF_HEADER]);
    expect(isPdfMagicBytes(junk)).toBe(true);
  });

  it("rejects non-PDF data (PNG)", () => {
    expect(isPdfMagicBytes(PNG_HEADER)).toBe(false);
  });

  it("rejects empty and tiny buffers", () => {
    expect(isPdfMagicBytes(Buffer.alloc(0))).toBe(false);
    expect(isPdfMagicBytes(Buffer.from("%PD"))).toBe(false);
  });

  it("rejects a text file faking the extension", () => {
    expect(isPdfMagicBytes(Buffer.from("hello, this is not a pdf"))).toBe(false);
  });
});

describe("sanitizeFilename", () => {
  it("strips path traversal components", () => {
    expect(sanitizeFilename("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(sanitizeFilename("C:\\Users\\evil\\invoice.pdf")).toBe("invoice.pdf");
  });

  it("replaces dangerous characters", () => {
    expect(sanitizeFilename("fàctura <final>?.pdf")).toBe("f_ctura_final_.pdf");
  });

  it("removes control characters", () => {
    expect(sanitizeFilename("doc\u0000\u001fname.pdf")).toBe("docname.pdf");
  });

  it("appends .pdf when missing", () => {
    expect(sanitizeFilename("invoice1")).toBe("invoice1.pdf");
  });

  it("caps the length", () => {
    const long = "a".repeat(300) + ".pdf";
    expect(sanitizeFilename(long).length).toBeLessThanOrEqual(184);
  });

  it("falls back to document.pdf for fully sanitized names", () => {
    expect(sanitizeFilename("###.pdf")).toBe("document.pdf");
  });
});

describe("validatePdfUpload", () => {
  const max = 10 * 1024 * 1024;

  it("accepts a valid PDF", () => {
    const res = validatePdfUpload(PDF_HEADER, "my invoice.pdf", "application/pdf", max);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.filename).toBe("my_invoice.pdf");
  });

  it("rejects an empty file", () => {
    const res = validatePdfUpload(Buffer.alloc(0), "empty.pdf", "application/pdf", max);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("EMPTY_PDF");
  });

  it("rejects files over the size limit", () => {
    const res = validatePdfUpload(Buffer.alloc(100), "big.pdf", "application/pdf", 50);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("FILE_TOO_LARGE");
  });

  it("rejects a fake PDF (wrong magic bytes) even with a .pdf name and MIME", () => {
    const res = validatePdfUpload(Buffer.from("not really a pdf"), "fake.pdf", "application/pdf", max);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("INVALID_FILE_TYPE");
  });

  it("rejects a spoofed MIME with wrong bytes", () => {
    const res = validatePdfUpload(PNG_HEADER, "image.pdf", "application/pdf", max);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("INVALID_FILE_TYPE");
  });
});
