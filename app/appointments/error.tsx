"use client";

import { RefreshCcw } from "lucide-react";
import Link from "next/link";

export default function AppointmentError({ reset }: { reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-[0_28px_80px_rgb(38_46_77/10%)] sm:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">A small snag</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em]">We couldn&apos;t load that visit.</h1>
        <p className="mt-4 text-sm leading-6 text-ink-muted">Something went wrong on our end. Please try again in a moment.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold !text-white hover:bg-navy">
            <RefreshCcw aria-hidden="true" className="size-4" /> Try again
          </button>
          <Link href="/appointments" className="inline-flex items-center rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink hover:bg-canvas">All appointments</Link>
        </div>
      </section>
    </main>
  );
}
