import { ChevronRight } from "lucide-react";

import { BookingFlow, type BookingFlowData } from "@/components/clipper/booking-flow";
import { ThemeToggle } from "@/components/clipper/theme-toggle";

// Server component: only BookingFlow ships JavaScript to the browser.
export function PrismaticFlowHome(bookingData: BookingFlowData) {
  return (
    <main className="min-h-screen overflow-x-clip bg-canvas text-ink">
      <div className="relative isolate">
        <div aria-hidden="true" className="absolute -right-[22rem] -top-[34rem] -z-10 h-[70rem] w-[65rem] rotate-[28deg] bg-[linear-gradient(135deg,#ffdb80_4%,#ff8f70_28%,#d783ff_52%,#7a73ff_72%,#68d5ff_92%)] opacity-90 blur-[2px] dark:opacity-30" />
        <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-5 sm:px-8 sm:py-6 lg:px-12">
          <a href="#" className="shrink-0 text-2xl font-black tracking-[-0.07em]">clipper</a>
          <nav className="flex items-center gap-1 sm:gap-4"><ThemeToggle /><a href="/appointments" className="whitespace-nowrap px-2 py-2.5 text-sm font-semibold text-ink hover:text-brand-ink">Appointments</a><a href="#book-prism" className="whitespace-nowrap rounded-full bg-brand px-4 py-2.5 text-sm font-bold !text-white shadow-[0_6px_18px_rgba(99,91,255,.25)] hover:bg-navy sm:px-5">Book<span className="hidden min-[360px]:inline"> a visit</span> <ChevronRight aria-hidden="true" className="-mt-0.5 inline-block size-4 align-middle" /></a></nav>
        </header>

        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-24 sm:pt-16 lg:min-h-[44rem] lg:grid-cols-[1.08fr_0.92fr] lg:px-12 lg:pb-32 lg:pt-24">
          <div className="relative z-10">
            <h1 className="max-w-4xl text-[clamp(2.75rem,calc(1.75rem+5.5vw),7.2rem)] font-bold leading-[0.93] tracking-[-0.065em]">A calmer way to care for your favorite pet.</h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-ink-body sm:mt-7 sm:text-lg sm:leading-8">Clipper coordinates trusted groomers, neighborhood routes, and your pet’s routine—so a full salon arrives at your door exactly when you need it.</p>
            <div className="mt-9"><a href="#book-prism" className="inline-flex rounded-full bg-navy px-6 py-3 text-sm font-bold !text-white hover:bg-brand">Find a time <ChevronRight aria-hidden="true" className="-mt-0.5 inline-block size-4 align-middle" /></a></div>
          </div>
          <div className="relative mx-auto w-full max-w-md sm:max-w-lg lg:min-h-[38rem] lg:max-w-none">
            <div className="relative w-[94%] rounded-2xl bg-surface/95 p-5 pb-12 shadow-[0_30px_80px_rgba(50,50,93,.24)] ring-1 ring-ink/5 sm:p-6 sm:pb-12 lg:absolute lg:left-[4%] lg:top-[8%] lg:w-[84%] lg:pb-6">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-brand-ink">UPCOMING VISIT</p><p className="mt-2 text-2xl font-bold tracking-[-0.04em]">Luna’s Full Groom</p></div><span className="shrink-0 rounded-full bg-success-soft px-3 py-1 text-xs font-bold text-success-ink">Confirmed</span></div>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line-soft pt-5 text-sm"><Detail label="WHEN" value="Fri, Aug 21 · 10:00" /><Detail label="GROOMER" value="Ava Choi" /><Detail label="NEIGHBORHOOD" value="Hannam-dong" /><Detail label="TOTAL" value="₩95,000" /></div>
            </div>
            <div className="relative -mt-8 ml-auto w-[86%] rounded-2xl bg-navy p-5 lg:absolute lg:bottom-[4%] lg:right-0 lg:mt-0 lg:w-[76%] text-white shadow-[0_28px_70px_rgba(10,37,64,.32)] sm:p-6"><p className="text-xs font-bold text-[#80e9ff]">ROUTE MATCH</p><div className="mt-4 flex items-center justify-between gap-4"><div><p className="font-bold">Ava → Hannam</p><p className="mt-1 text-sm text-[#adbdcc]">12 min away · supplies packed</p></div><span className="grid size-10 place-items-center rounded-full bg-brand font-bold">A</span></div><div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full w-[72%] rounded-full bg-[linear-gradient(90deg,#80e9ff,#d783ff)]" /></div></div>
          </div>
        </section>
      </div>

      <BookingFlow sectionId="book-prism" {...bookingData} />
      <Footer className="border-line bg-surface text-ink-body" />
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) { return <div><p className="text-[0.6rem] font-bold tracking-[0.14em] text-ink-subtle">{label}</p><p className="mt-1 font-semibold">{value}</p></div>; }
function Footer({ className }: { className: string }) { return <footer className={`border-t px-5 py-8 sm:px-8 lg:px-12 ${className}`}><div className="mx-auto flex max-w-7xl flex-col gap-3 text-xs font-semibold sm:flex-row sm:items-center sm:justify-between"><span>Clipper · Seoul, 2015</span><span>Thoughtful grooming, coordinated.</span></div></footer>; }
