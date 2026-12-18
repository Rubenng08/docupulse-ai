import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuPulse AI — Analizador inteligente de documentos y facturas",
  description:
    "Sube PDFs (facturas o documentos generales), extrae datos estructurados validados con Zod y chatea con tus documentos con citas verificables.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen flex flex-col">
        <header className="border-b bg-white sticky top-0 z-40">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <a href="/" className="flex items-center gap-2 font-bold text-lg" aria-label="DocuPulse AI - inicio">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">DP</span>
              DocuPulse <span className="text-brand-600">AI</span>
            </a>
            <nav className="flex items-center gap-4 text-sm text-slate-600" aria-label="Navegación principal">
              <a href="/" className="hover:text-slate-900">Panel</a>
              <a
                href="https://github.com/Rubenng08"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-900"
              >
                GitHub
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="mt-auto border-t bg-white py-4 text-center text-xs text-slate-500">
          DocuPulse AI — Next.js + RAG + extracción JSON validada · Portfolio de{" "}
          <a className="underline" href="https://github.com/Rubenng08" target="_blank" rel="noopener noreferrer">
            Rubenng08
          </a>
        </footer>
      </body>
    </html>
  );
}
