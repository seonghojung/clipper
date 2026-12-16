import Link from "next/link";

import { BookingLookup } from "@/components/clipper/booking-lookup";
import { ThemeToggle } from "@/components/clipper/theme-toggle";

// Bookings are private: customers find theirs by reference and pet name instead of browsing a list.
export default function AppointmentsPage() {
  return (
    <main className="min-h-screen bg-canvas text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Link href="/" className="text-2xl font-black tracking-[-0.07em]">clipper</Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/#book-prism" className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold !text-white">Book a visit ›</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1fr_28rem] lg:items-start">
        <div>
          <p className="text-sm font-bold text-brand-ink">Your visit</p>
          <h1 className="mt-3 text-[clamp(3rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.065em]">Find your booking</h1>
          <p className="mt-5 max-w-md text-base leading-7 text-ink-muted">Enter the booking reference from your confirmation page and your pet’s name to see, reschedule or cancel your visit.</p>
        </div>
        <BookingLookup />
      </section>
    </main>
  );
}
