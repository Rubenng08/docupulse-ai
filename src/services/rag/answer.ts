import { AppError } from "@/lib/errors";
import { buildChatPrompt } from "@/services/llm/prompts";
import { createLlmProvider } from "@/services/llm/client";
import { MockLlmProvider, mockChatAnswer } from "@/services/llm/mock";
import { TfidfIndex } from "./retrieval";
import type { IndexedChunk } from "./retrieval";
import type { ChatResponse, Citation } from "@/schemas/chat";

/**
 * Answer builder: retrieve top-k relevant chunks with TF-IDF, then answer
 * strictly from that context. Anti-hallucination: if no chunk scores above
 * the relevance threshold we return a clear "not found" without calling the LLM.
 */
export async function answerQuestion(
  chunks: IndexedChunk[],
  question: string
): Promise<ChatResponse> {
  const index = new TfidfIndex(chunks);
  const hits = index.search(question, 4);

  const MIN_SCORE = 0.35;
  if (hits.length === 0 || hits[0].score < MIN_SCORE) {
    return {
      answer: "No encuentro esa información en el documento. Prueba a preguntar por datos que aparezcan en el texto (fechas, importes, nombres…).",
      citations: [],
      found: false,
    };
  }

  const relevantChunks = hits.map((h) => h.chunk);
  const provider = createLlmProvider();

  if (provider.name === "mock") {
    const mock = new MockLlmProvider();
    const mapped = relevantChunks.map((c) => ({
      index: chunks.findIndex((x) => x === c),
      page: c.page,
      content: c.content,
    }));
    return mockChatAnswer(question, mapped);
  }

  const call = await provider.complete(buildChatPrompt(question, relevantChunks.map((c) => c.content)));
  let answer = call.content.trim();
  // strip fences from chat answers too
  const fence = answer.match(/```(?:[\w]*)?\s*([\s\S]*?)```/);
  if (fence) answer = fence[1].trim();

  const citations: Citation[] = relevantChunks.map((c) => ({
    chunkIndex: chunks.findIndex((x) => x === c),
    page: c.page,
    excerpt: c.content.slice(0, 200),
  }));

  const notFound = /no encuentro|not found|no aparece en el documento/i.test(answer) && answer.length < 120;
  return { answer, citations: notFound ? [] : citations, found: !notFound };
}
