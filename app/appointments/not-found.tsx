import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";

export default function AppointmentNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-[0_28px_80px_rgb(38_46_77/10%)] sm:px-10">
        <div className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
          <SearchX aria-hidden="true" className="size-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">That link wandered off</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em]">We can&apos;t find that visit.</h1>
        <p className="mt-4 text-sm leading-6 text-ink-muted">Check the booking reference and try again, or start a fresh Clipper booking.</p>
        <Link href="/#book" className="mt-7 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold !text-white hover:bg-navy">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to booking
        </Link>
      </section>
    </main>
  );
}
