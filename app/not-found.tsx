import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-[0_28px_80px_rgb(38_46_77/10%)] sm:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-ink">Page not found</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em]">We can’t find that page.</h1>
        <p className="mt-4 text-sm leading-6 text-ink-muted">The link may be old or mistyped. You can start a new booking from the home page.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/#book-prism" className="inline-flex items-center rounded-full bg-brand px-5 py-2.5 text-sm font-bold !text-white hover:bg-navy">Book a visit</Link>
          <Link href="/" className="inline-flex items-center rounded-full border border-line px-5 py-2.5 text-sm font-bold text-ink hover:bg-canvas">Go home</Link>
        </div>
      </section>
    </main>
  );
}
