"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

// Direct imports: the @/components/ui barrel would pull Radix Select/RadioGroup
// and react-day-picker into this client bundle.
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const inputClassName = "mt-2 h-12 rounded-md border-line bg-surface px-4 font-normal text-ink focus-visible:ring-brand";

/** Finds a booking from its reference and pet name, then opens it. */
export function BookingLookup() {
  const router = useRouter();
  const id = useId();
  const [reference, setReference] = useState("");
  const [petName, setPetName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!reference.trim() || !petName.trim()) {
      setError("Enter your booking reference and pet name.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: reference.trim(), petName: petName.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { reference?: string; error?: string };
      if (!response.ok || !data.reference) {
        setError(data.error || "We couldn’t look up that booking. Please try again.");
        setSubmitting(false);
        return;
      }
      // Stay in the submitting state until the booking page renders.
      router.push(`/appointments/${encodeURIComponent(data.reference)}`);
    } catch {
      setError("We couldn’t look up that booking. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-[0_28px_80px_rgb(38_46_77/10%)] sm:p-8">
      {error ? <Alert className="border-danger-line bg-danger-soft text-danger-ink"><AlertDescription>{error}</AlertDescription></Alert> : null}
      <div>
        <Label htmlFor={`${id}-reference`} className="block text-xs font-bold text-ink-muted">Booking reference</Label>
        <Input id={`${id}-reference`} name="reference" required autoComplete="off" autoCapitalize="characters" spellCheck={false} value={reference} onChange={(event) => { setReference(event.target.value); setError(""); }} placeholder="e.g. CLP-AB23CD" className={`${inputClassName} font-mono uppercase tracking-[0.08em] placeholder:normal-case placeholder:tracking-normal`} />
      </div>
      <div>
        <Label htmlFor={`${id}-pet-name`} className="block text-xs font-bold text-ink-muted">Pet name on the booking</Label>
        <Input id={`${id}-pet-name`} name="petName" required autoComplete="off" value={petName} onChange={(event) => { setPetName(event.target.value); setError(""); }} placeholder="e.g. Luna" className={inputClassName} />
      </div>
      <Button type="submit" disabled={submitting} className="h-12 w-full rounded-md bg-brand text-sm font-bold !text-white shadow-none hover:bg-brand/90">
        {submitting ? "Finding your booking…" : "Find my booking"}
      </Button>
    </form>
  );
}
