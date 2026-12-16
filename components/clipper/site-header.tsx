import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { ThemeToggle } from "@/components/clipper/theme-toggle";
import { BOOKING_HREF } from "@/lib/clipper/constants";
import { cn } from "@/lib/utils";

/** The one header every page shares. `className` sets the page's width and side padding. */
export function SiteHeader({ className }: { className?: string }) {
  return (
    <header className={cn("relative mx-auto flex items-center justify-between gap-3 py-5 sm:py-6", className)}>
      <Link href="/" className="shrink-0 text-2xl font-black tracking-[-0.07em] text-ink">clipper</Link>
      <nav aria-label="Main" className="flex items-center gap-1 sm:gap-4">
        <ThemeToggle />
        {/* No prefetch: the header is on every page, and /appointments loads every booking from D1. */}
        <Link href="/appointments" prefetch={false} className="whitespace-nowrap px-2 py-2.5 text-sm font-semibold text-ink hover:text-brand-ink">Appointments</Link>
        <Link href={BOOKING_HREF} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-4 py-2.5 text-sm font-bold !text-white shadow-[0_6px_18px_rgba(99,91,255,.25)] hover:bg-navy sm:px-5">
          Book<span className="hidden min-[360px]:inline"> a visit</span> <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </nav>
    </header>
  );
}

/** The one footer every page shares. `className` sets the page's width and spacing. */
export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("relative mx-auto flex flex-col gap-2 border-t border-line py-6 text-xs font-semibold text-ink-subtle sm:flex-row sm:items-center sm:justify-between", className)}>
      <span>Clipper · Seoul, Korea</span>
      <span>Thoughtful grooming, right at home.</span>
    </footer>
  );
}
