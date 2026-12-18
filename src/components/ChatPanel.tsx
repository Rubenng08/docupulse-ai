"use client";

import { useState, useEffect, useRef } from "react";

export type Citation = { chunkIndex: number; page: number | null; excerpt: string };
export type ChatMsg = { id: string; role: string; content: string; citations: string; createdAt: string };

function parseCitations(json: string): Citation[] {
  try {
    return JSON.parse(json) as Citation[];
  } catch {
    return [];
  }
}

export default function ChatPanel({
  documentId,
  initialMessages,
  disabled,
}: {
  documentId: string;
  initialMessages: ChatMsg[];
  disabled?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(initialMessages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  async function send() {
    const question = input.trim();
    if (!question || sending) return;
    setError(null);
    setSending(true);
    setInput("");
    const now = new Date().toISOString();
    setMessages((m) => [
      ...m,
      { id: `tmp-u-${now}`, role: "user", content: question, citations: "[]", createdAt: now },
    ]);
    try {
      const res = await fetch(`/api/documents/${documentId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? `Error HTTP ${res.status}`);
      }
      const data = (await res.json()) as { answer: string; citations: Citation[] };
      setMessages((m) => [
        ...m,
        {
          id: `tmp-a-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          citations: JSON.stringify(data.citations),
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar la pregunta.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-200 bg-white" aria-label="Chat con el documento">
      <header className="border-b px-4 py-3">
        <h2 className="font-semibold">Chatea con el documento</h2>
        <p className="text-xs text-slate-500">RAG con búsqueda TF-IDF local. Respuestas solo con contexto del PDF, con citas.</p>
      </header>

      <div className="max-h-96 min-h-[200px] flex-1 overflow-y-auto scrollbar-thin p-4">
        {messages.length === 0 && !sending && (
          <p className="py-8 text-center text-sm text-slate-500">
            Haz una pregunta sobre el documento: «¿Cuál es el importe total?», «¿Qué fechas son importantes?»…
          </p>
        )}
        <ul className="space-y-3">
          {messages.map((m) =>
            m.role === "user" ? (
              <li key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-3 py-2 text-sm text-white">
                  {m.content}
                </div>
              </li>
            ) : (
              <li key={m.id} className="flex justify-start">
                <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-sm text-slate-800">
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {parseCitations(m.citations).length > 0 && (
                    <div className="mt-2 border-t border-slate-200 pt-2">
                      <p className="mb-1 text-xs font-semibold text-slate-500">Citas:</p>
                      <ul className="space-y-1">
                        {parseCitations(m.citations).map((c, i) => (
                          <li key={i} className="text-xs text-slate-600">
                            <span className="font-medium">Fragmento {c.chunkIndex + 1}</span>
                            {c.page !== null && <span> (pág. {c.page})</span>}: «{c.excerpt}»
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </li>
            )
          )}
          {sending && (
            <li className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2 text-sm text-slate-500" aria-live="polite">
                Buscando en el documento…
              </div>
            </li>
          )}
        </ul>
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="mx-4 mb-2 rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="border-t p-3">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
            placeholder={disabled ? "Analiza el documento primero" : "Escribe tu pregunta…"}
            disabled={disabled || sending}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none disabled:bg-slate-50"
            aria-label="Pregunta sobre el documento"
          />
          <button
            onClick={send}
            disabled={disabled || sending || !input.trim()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Enviar
          </button>
        </div>
      </div>
    </section>
  );
}
