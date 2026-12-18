/**
 * Local keyword/TF-IDF retrieval — no external embeddings required.
 * Small, deterministic, fully testable scoring module.
 */

const STOPWORDS = new Set([
  "el","la","los","las","un","una","unos","unas","de","del","al","a","ante","bajo","con","contra","desde","en","entre",
  "hacia","para","por","segun","sin","sobre","tras","y","o","u","e","que","como","es","son","ser","fue","the","of","to",
  "and","is","in","on","for","with","at","by","this","that","it","as","cual","cuales","donde","cuando","que","qué",
  "cómo","cuál","cuáles","cuánto","cuánta","cuántos","cuántas","quién","quienes","dónde","cuándo","cuanto",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents so "facturación" matches "facturacion"
    .split(/[^a-z0-9ñü]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

export type IndexedChunk = { index: number; content: string; page: number | null };

type ScoredDoc = { tf: Map<string, number>; length: number };

/**
 * TF-IDF index over chunks. IDF uses the standard smoothing variant.
 */
export class TfidfIndex {
  private docs: ScoredDoc[] = [];
  private df = new Map<string, number>();
  private chunks: IndexedChunk[] = [];

  constructor(chunks: IndexedChunk[]) {
    this.chunks = chunks;
    for (const chunk of chunks) {
      const tokens = tokenize(chunk.content);
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      this.docs.push({ tf, length: tokens.length });
      for (const t of new Set(tokens)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    }
  }

  private idf(term: string): number {
    const n = this.docs.length || 1;
    const d = this.df.get(term) ?? 0;
    return Math.log((n + 1) / (d + 1)) + 1; // smoothed, always > 0
  }

  /** Returns chunks ranked by TF-IDF cosine-like score vs. the query. */
  search(query: string, topK = 4): { chunk: IndexedChunk; score: number }[] {
    const qTokens = tokenize(query);
    if (qTokens.length === 0 || this.docs.length === 0) return [];
    const qTf = new Map<string, number>();
    for (const t of qTokens) qTf.set(t, (qTf.get(t) ?? 0) + 1);

    const results = this.docs.map((doc, i) => {
      let score = 0;
      for (const [term, qf] of qTf) {
        const docTf = doc.tf.get(term);
        if (!docTf) continue;
        score += (qf * docTf * this.idf(term)) / (doc.length || 1);
      }
      // Small boost for exact phrase matches
      if (query.trim().length > 4 && this.chunks[i].content.toLowerCase().includes(query.trim().toLowerCase())) {
        score += 1.5;
      }
      return { chunk: this.chunks[i], score };
    });

    return results
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
