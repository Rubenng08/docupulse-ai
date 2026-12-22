# DocuPulse AI

**Intelligent document & invoice analyzer** — upload a PDF (invoice or any document), get strictly-validated structured JSON extracted by an LLM, chat with the document via local RAG with verifiable citations, and export the results (CSV / JSON / XLSX).

Portfolio project by [Rubenng08](https://github.com/Rubenng08). Built to demonstrate **reliable, typed, validated LLM integration** — not a naive wrapper.

**Ver todos los checks:** verifica la documentación que se encuentra a continuación. Se ejecuta `npx tsc --noEmit`, `vitest`, `next build` y la seed de Prisma en CI local.

---

## Highlights

- **Strict JSON extraction with automatic self-healing retries** — every LLM response is parsed with a Zod schema; on validation failure, the Zod errors are fed back into the prompt and the model retries (max 2).
- **Provider-agnostic LLM layer** — works with OpenAI, OpenRouter, Groq or any OpenAI-compatible endpoint. Timeout via `AbortController`, exponential-backoff retries, and a full error taxonomy (429 → friendly Spanish message, 401 → invalid key, timeouts, etc.).
- **Deterministic mock mode (zero cost)** — no API key? `LLM_MODE=mock` returns realistic, schema-valid JSON for both invoices and generic documents, and deterministic RAG answers. Tests and demos run with zero API cost.
- **Local RAG without embeddings** — ~800-char chunks with 150-char overlap, TF-IDF retrieval scoring implemented from scratch (unit-tested). Anti-hallucination: if the answer is not in the retrieved context, the assistant says so explicitly and returns no citations.
- **Real PDF validation** — magic-bytes check (`%PDF-`), 10 MB limit, filename sanitization, scanned/empty/corrupt PDF detection with clear Spanish error messages.
- **Exports** — CSV (RFC 4180 escaping + Excel BOM), JSON (re-validated before export), XLSX via a dependency-free SpreadsheetML generator.
- **SQLite via Prisma** — schema written to be portable to Postgres (no SQLite-specific types in columns; enums replaced by validated strings).

## Architecture

```
┌─────────────────────────── Next.js App Router (port 3000) ───────────────────────────┐
│                                                                                       │
│  UI (Spanish, responsive)                 API route handlers                          │
│  /                dashboard               POST /api/documents              upload     │
│  /documents/[id]  detail + chat           GET  /api/documents              list       │
│                                           GET/DELETE /api/documents/[id]              │
│  UploadDropzone  DocumentList             POST /api/documents/[id]/analyze ──┐        │
│  InvoiceView     DocSummaryView           POST /api/documents/[id]/chat  ──┐│        │
│  ChatPanel       ExportButtons            GET  /api/documents/[id]/export  ││        │
│          │                                 │                              ││        │
│          ▼                                 ▼                              ▼│        │
│  src/services/pdf/   src/services/llm/   src/services/rag/   src/services/export/     │
│   validate.ts         client.ts           chunking.ts          csv.ts (RFC 4180)      │
│   (magic bytes,       (timeout, retry,    TF-IDF retrieval     xlsx.ts (SpreadsheetML)│
│    sanitize)           backoff)            answer + citations                          │
│                            │                                                     │
│                       prompts.ts ── mock.ts (deterministic, zero-cost)               │
│                            │                                                     │
│                       analyze.ts: strict Zod parse + retry w/ error feedback          │
│                                                                                       │
│  src/schemas/ (Zod: invoice, genericDoc, chat)  ── validated everywhere ──┐           │
│  src/lib/ (env via Zod, AppError taxonomy, Prisma client)                 │           │
└───────────────────────────────────────────────────────────────────────────┼───────────┘
                                                                            ▼
                                              SQLite (prisma/dev.db): Document, ExtractedData,
                                              Chunk, ChatMessage          uploads/ (gitignored)
```

### Analysis pipeline (JSON extraction)

```
PDF ─▶ magic-byte validation ─▶ text extraction (pdf-parse) ─▶ docType detection (heuristics)
    ─▶ prompt builder (schema embedded) ─▶ LLM call (timeout + backoff)
    ─▶ strip fences / extract JSON ─▶ strict Zod parse ──fail──▶ retry prompt w/ Zod errors (max 2)
    ─▶ persist ExtractedData + Chunks ─▶ status ANALYZED / FAILED + friendly Spanish error
```

### RAG pipeline

```
page texts ─▶ chunk (800 chars, 150 overlap, sentence-aware cuts, page attribution)
question  ─▶ TF-IDF scoring over chunks ─▶ top-k (threshold 0.35)
          ─▶ if no relevant chunk: "No encuentro esa información en el documento." (no LLM call)
          ─▶ else: answer strictly from context + citations [{chunkIndex, page, excerpt}]
```

## Quick start

```bash
npm install
cp .env.example .env        # defaults to mock mode — no API key needed
npm run db:push             # create SQLite database
npm run db:seed             # 3 sample documents (2 analyzed, ready to explore)
npm run dev                 # http://localhost:3000
```

Tests & quality gates:

```bash
npm run typecheck           # tsc --noEmit
npm run test                # Vitest (72 tests: MIME, sanitize, chunking, TF-IDF, Zod, CSV, mock, retry)
npm run build               # production build
```

> **Seed without real PDFs:** the seeded documents have status `ANALYZED` with pre-filled `ExtractedData`, chunks and chat messages, so the dashboard and detail pages work instantly after clone. Uploads of new PDFs are stored in `uploads/` (gitignored, never committed).

## Environment variables

| Variable          | Default                    | Purpose                                                        |
| ----------------- | -------------------------- | -------------------------------------------------------------- |
| `LLM_API_KEY`     | *(empty)*                  | API key for the provider. Empty ⇒ mock mode.                   |
| `LLM_BASE_URL`    | `https://api.openai.com/v1`| Any OpenAI-compatible endpoint.                                |
| `LLM_MODEL`       | `gpt-4o-mini`              | Model name.                                                    |
| `LLM_MODE`        | `mock`                     | `live` + API key enables real calls; anything else = mock.      |
| `LLM_TIMEOUT_MS`  | `30000`                    | Per-request timeout (AbortController).                          |
| `LLM_MAX_RETRIES` | `2`                        | Transport-level retries with exponential backoff.               |
| `DATABASE_URL`    | `file:./dev.db`            | Prisma/SQLite URL.                                              |
| `MAX_UPLOAD_MB`   | `10`                       | Upload size limit.                                              |

### Provider setup

- **Mock (default)** — zero cost, deterministic. Ideal for tests and demos.
- **OpenAI** — `LLM_MODE=live`, `LLM_API_KEY=sk-...`
- **OpenRouter** — `LLM_BASE_URL=https://openrouter.ai/api/v1`, `LLM_API_KEY=...`
- **Groq** — `LLM_BASE_URL=https://api.groq.com/openai/v1`, `LLM_MODEL=llama-3.1-70b-versatile`

## Project structure

```
src/
  app/                    # pages + API route handlers
  components/             # UploadDropzone, DocumentList, InvoiceView, DocSummaryView,
                          # ChatPanel, ExportButtons, StatusBadge, ErrorAlert, LoadingStates
  services/pdf/           # upload validation + sanitization, text extraction
  services/llm/           # client (timeout/retry), provider factory, mock, prompts, analyze
  services/rag/           # chunking (overlap), TF-IDF retrieval, answer builder w/ citations
  services/export/        # CSV (escaped), XLSX (SpreadsheetML)
  schemas/                # Zod schemas + inferred TS types (invoice, genericDoc, chat)
  lib/                    # prisma client, Zod-parsed env, AppError taxonomy
tests/                    # Vitest unit tests (pure logic only)
prisma/                   # schema.prisma + seed.ts
```

## Screenshots

| Dashboard | Document detail | RAG chat with citations | Export history |
| ---------- | --------------- | ----------------------- | -------------- |
| ![Landing](docs/screenshots/landing.png) | ![Document detail](docs/screenshots/document-detail.png) | ![RAG chat](docs/screenshots/rag-chat.png) | ![Exports history](docs/screenshots/exports-history.png) |

## License

MIT License © 2026 Rubenng08 — see [LICENSE](./LICENSE).

## Sección en español

**DocuPulse AI** — analizador inteligente de documentos y facturas.

- Sube un PDF (factura o documento general) y obtén datos estructurados **validados con esquemas Zod estrictos**; si la IA devuelve JSON no válido, el sistema reintenta alimentando el error de validación al prompt (máx. 2 reintentos).
- **Chatea con tus documentos** mediante RAG local (chunking con solapamiento + scoring TF-IDF implementado a mano, sin embeddings externos). Cada respuesta incluye citas verificables con el fragmento y la página. Si la respuesta no está en el documento, el asistente lo dice claramente (anti-alucinaciones).
- **Modo mock determinista** incluido: toda la app funciona sin clave de API y sin coste.
- Errores claros en español: PDF corrupto, PDF escaneado sin texto, archivo demasiado grande, clave de API inválida, límite 429, timeout, etc.
- Exportación a **CSV, JSON y XLSX** con los datos re-validados antes de exportar.

Puesta en marcha:

```bash
npm install && cp .env.example .env
npm run db:push && npm run db:seed
npm run dev   # http://localhost:3000
```

Limitaciones conocidas: la extracción de PDF escaneados (imágenes) requiere OCR y no está incluida; el XLSX usa el formato SpreadsheetML 2003 (abre correctamente en Excel/LibreOffice/Google Sheets) en lugar de SheetJS para mantener las dependencias mínimas.
