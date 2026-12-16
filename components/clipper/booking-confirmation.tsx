import { Check, Heart, Sparkles, X } from "lucide-react";

import { formatSeoulWeekdayDate } from "@/lib/clipper/time";
import type { AppointmentDetails } from "@/lib/clipper/types";

import { BookingReference } from "./booking-reference";

type BookingConfirmationProps = {
  appointment: AppointmentDetails;
  /** Arrived straight from the booking form (`?new=1`), not from a saved link. */
  justBooked?: boolean;
};

type ConfirmationDetails = {
  reference?: string | null;
  bookingReference?: string;
  startsAt?: Date | number | string | null;
  status?: string | null;
  pet?: { name?: string | null } | null;
};

const statusLabels: Record<string, string> = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  pending: "Pending",
};

export function BookingConfirmation({ appointment, justBooked = false }: BookingConfirmationProps) {
  const details = appointment as unknown as ConfirmationDetails;
  const petName = details.pet?.name ?? "your pet";
  const status = statusLabels[details.status ?? ""] ?? "Booked";
  const cancelled = details.status === "cancelled";
  const visitDay = formatSeoulWeekdayDate(details.startsAt, "your chosen day");

  return (
    <section className="relative overflow-hidden rounded-2xl bg-navy px-5 py-8 text-white shadow-[0_28px_80px_rgba(10,37,64,0.24)] sm:px-8 sm:py-10">
      <div className="relative max-w-xl">
        <div className="mb-6 flex size-12 items-center justify-center rounded-full bg-white text-brand-ink shadow-sm">
          {cancelled ? <X aria-hidden="true" className="size-6" strokeWidth={3} /> : <Check aria-hidden="true" className="size-6" strokeWidth={3} />}
        </div>
        <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#80e9ff]">
          <Sparkles aria-hidden="true" className="size-3.5" /> {justBooked && !cancelled ? "Booked just now" : status}
        </p>
        <h1 className="max-w-lg text-4xl font-bold leading-[0.98] tracking-[-0.055em] sm:text-6xl">
          {cancelled ? `${petName}'s visit is cancelled.` : `${petName} is on the books.`}
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-[#adbdcc] sm:text-lg">
          {cancelled
            ? `Your visit on ${visitDay} won't go ahead. We hope to see you again soon.`
            : `We'll see you on ${visitDay}. Your groomer will bring the good towels—and a little extra patience.`}
        </p>
        <div className="mt-8 rounded-xl bg-white/10 px-4 py-4 sm:px-5">
          <BookingReference reference={appointment.reference} />
          {cancelled ? null : (
            <p className={`mt-3 text-sm leading-6 ${justBooked ? "font-semibold text-white" : "text-[#d6e2ec]"}`}>
              Save this reference. You&apos;ll need it and {petName}&apos;s name to change or cancel the visit online.
            </p>
          )}
        </div>
        <p className="mt-6 inline-flex items-center gap-2 text-sm text-[#d6e2ec]"><Heart aria-hidden="true" className="size-4 fill-current" /> Made for good pets</p>
      </div>
    </section>
  );
}
