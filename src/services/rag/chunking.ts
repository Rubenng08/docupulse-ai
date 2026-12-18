/**
 * Text chunking with overlap for RAG.
 * - Target chunk size: ~800 chars, 150 chars overlap.
 * - Tries to cut at sentence/word boundaries to keep chunks readable.
 * - Pure, deterministic, unit-tested.
 */

export type TextChunk = { index: number; content: string; page: number | null };

export function chunkText(
  text: string,
  opts?: { chunkSize?: number; overlap?: number }
): { index: number; content: string }[] {
  const chunkSize = opts?.chunkSize ?? 800;
  const overlap = Math.min(opts?.overlap ?? 150, Math.floor(chunkSize / 2));

  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= chunkSize) return [{ index: 0, content: clean }];

  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);
    if (end < clean.length) {
      // Prefer cutting at a sentence boundary, then a word boundary
      const window = clean.slice(start, end);
      const lastDot = window.lastIndexOf(". ");
      const lastSpace = window.lastIndexOf(" ");
      if (lastDot > chunkSize * 0.5) end = start + lastDot + 1;
      else if (lastSpace > chunkSize * 0.5) end = start + lastSpace;
    }
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = end - overlap;
  }
  return chunks
    .filter((c) => c.length > 0)
    .map((content, index) => ({ index, content }));
}

/**
 * Chunks with page attribution. `pages` are page texts; we track offsets to
 * attribute each chunk to the page it mostly comes from.
 */
export function chunkPages(pages: { page: number; text: string }[]): TextChunk[] {
  const all = pages.flatMap((p) =>
    chunkText(p.text).map((c) => ({ ...c, page: p.page }))
  );
  return all;
}
