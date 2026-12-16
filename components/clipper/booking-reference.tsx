"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

/** The booking reference, large and copyable: with the pet's name it's how customers get back to a visit. */
export function BookingReference({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
    } catch {
      // Clipboard blocked: the reference is select-all, so it can still be copied by hand.
      return;
    }
    setCopied(true);
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#adbdcc]">Booking reference</p>
        <p className="mt-1 select-all font-mono text-2xl font-bold tracking-[0.12em] text-white">{reference}</p>
      </div>
      <Button type="button" onClick={copy} className="rounded-full bg-white px-4 font-bold text-navy hover:bg-white/85">
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <span role="status" className="sr-only">{copied ? "Booking reference copied." : ""}</span>
    </div>
  );
}
