import Link from "next/link";
import type { ReactNode } from "react";

/** Class for the main action on a status page (a button or a link). */
export const statusActionClassName = "inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold !text-white hover:bg-navy";

/** Full-screen card for error and not-found pages: a message, the page's main action, and "Go home". */
export function StatusPage({ eyebrow, title, action, children }: { eyebrow: string; title: string; action: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-[0_28px_80px_rgb(38_46_77/10%)] sm:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em]">{title}</h1>
        <p className="mt-4 text-sm leading-6 text-ink-muted">{children}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {action}
          <Link href="/" className="inline-flex items-center rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink hover:bg-canvas">Go home</Link>
        </div>
      </section>
    </main>
  );
}
