"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** The booking reference, large and copyable: with the pet's name it's how customers get back to a visit. */
export function BookingReference({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the reference is select-all, so it can still be copied by hand.
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#adbdcc]">Booking reference</p>
        <p className="mt-1 select-all font-mono text-2xl font-bold tracking-[0.12em] text-white">{reference}</p>
      </div>
      <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-navy transition-colors hover:bg-white/85">
        {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
        {copied ? "Copied" : "Copy"}
      </button>
      <span role="status" className="sr-only">{copied ? "Booking reference copied." : ""}</span>
    </div>
  );
}
