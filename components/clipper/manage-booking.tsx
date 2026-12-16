"use client";

import { ArrowUpRight, CalendarClock, Phone, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

// Direct imports: the @/components/ui barrel would pull Radix Select/RadioGroup
// and react-day-picker into this client bundle.
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CUSTOMER_CHANGE_CUTOFF_HOURS } from "@/lib/clipper/constants";
import { formatMoney, formatSeoulDateTime } from "@/lib/clipper/time";
import type { AvailableSlot, GroomingPackage } from "@/lib/clipper/types";
import { cn } from "@/lib/utils";

import { SlotPicker } from "./slot-picker";

export type ManageBookingProps = {
  reference: string;
  neighborhood: string;
  packageId: string;
  /** ISO 8601 instant. */
  startsAt: string;
  priceCents: number;
  packages: GroomingPackage[];
  /** `editable`: online changes allowed. `closed`: past the cutoff or finished. `cancelled`: final. */
  state: "editable" | "closed" | "cancelled";
};

type Panel = "none" | "reschedule" | "cancel";

const PHONE_DISPLAY = "02-555-0142";
const PHONE_HREF = "tel:+8225550142";

const inputClassName = "mt-2 h-11 rounded-md border-[#dbe3ef] bg-white px-4 text-base font-normal text-[#0a2540] focus-visible:ring-[#635bff]";

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

export function ManageBooking({ reference, neighborhood, packageId, startsAt, priceCents, packages, state }: ManageBookingProps) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>("none");
  const [petName, setPetName] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState(packageId);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedStartsAt, setSelectedStartsAt] = useState(startsAt);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const slotsRequest = useRef<AbortController | null>(null);

  const selectedPackage = packages.find((pkg) => pkg.id === selectedPackageId);
  const packageChanged = selectedPackageId !== packageId;
  const timeChanged = Boolean(selectedStartsAt) && selectedStartsAt !== startsAt;
  const newPriceCents = packageChanged ? (selectedPackage?.priceCents ?? priceCents) : priceCents;

  async function loadSlots(forPackageId: string) {
    slotsRequest.current?.abort();
    const controller = new AbortController();
    slotsRequest.current = controller;
    setLoadingSlots(true);
    setSlotsError("");

    try {
      const query = new URLSearchParams({ neighborhood, packageId: forPackageId, reference });
      const response = await fetch(`/api/booking-slots?${query}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Could not load booking slots");
      const data = (await response.json()) as { slots: AvailableSlot[] };
      if (controller.signal.aborted) return;
      setSlots(data.slots);
      // Keep the current time selected when it still fits, so changing only the service is one click.
      setSelectedStartsAt(data.slots.some((slot) => slot.startsAt === startsAt) ? startsAt : "");
    } catch {
      if (controller.signal.aborted) return;
      setSlots([]);
      setSelectedStartsAt("");
      setSlotsError("We couldn’t check available times. Please try again.");
    } finally {
      if (!controller.signal.aborted) setLoadingSlots(false);
    }
  }

  function openPanel(next: Panel) {
    setError("");
    setNotice("");
    setPanel(next);
    if (next === "reschedule") {
      setSelectedPackageId(packageId);
      void loadSlots(packageId);
    }
  }

  function closePanel() {
    slotsRequest.current?.abort();
    setLoadingSlots(false);
    setError("");
    setPanel("none");
  }

  function handlePackageChange(nextPackageId: string) {
    setError("");
    if (nextPackageId === selectedPackageId) return;
    setSelectedPackageId(nextPackageId);
    void loadSlots(nextPackageId);
  }

  async function submitReschedule() {
    if (!petName.trim()) {
      setError("Enter your pet’s name to confirm it’s your booking.");
      return;
    }
    if (!selectedStartsAt || (!timeChanged && !packageChanged)) return;

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petName: petName.trim(),
          startsAt: timeChanged ? selectedStartsAt : undefined,
          packageId: packageChanged ? selectedPackageId : undefined,
        }),
      });

      if (!response.ok) {
        setError(await readError(response, "We couldn’t change that visit. Please try again."));
        // A taken slot or a closed window: refresh what's actually open.
        if (response.status === 409) void loadSlots(selectedPackageId);
        return;
      }

      setPanel("none");
      setPetName("");
      setNotice(`Your visit is now ${formatSeoulDateTime(selectedStartsAt)}.`);
      router.refresh();
    } catch {
      setError("We couldn’t change that visit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCancel() {
    if (!petName.trim()) {
      setError("Enter your pet’s name to confirm it’s your booking.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petName: petName.trim() }),
      });

      if (!response.ok) {
        setError(await readError(response, "We couldn’t cancel that visit. Please try again."));
        return;
      }

      setPanel("none");
      setPetName("");
      setNotice("Your visit has been cancelled.");
      router.refresh();
    } catch {
      setError("We couldn’t cancel that visit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const noticeBanner = notice ? (
    <Alert className="mb-4 border-[#bfe8db] bg-[#e7f8f1] text-[#08775d]"><AlertDescription>{notice}</AlertDescription></Alert>
  ) : null;

  if (state === "cancelled") {
    return (
      <div className="mt-8">
        {noticeBanner}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#dbe3ef] bg-white px-5 py-5 text-sm text-[#53627a] sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p className="font-semibold text-[#0a2540]">This visit was cancelled.</p>
            <p className="mt-1">Cancelled visits can’t be restored, but you can book a new one anytime.</p>
          </div>
          <Link href="/#book-prism" className="inline-flex items-center gap-2 font-bold text-[#635bff] hover:text-[#0a2540]">
            Book a new visit <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (state === "closed") {
    return (
      <div className="mt-8">
        {noticeBanner}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#dbe3ef] bg-white px-5 py-5 text-sm text-[#53627a] sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p className="font-semibold text-[#0a2540]">Need to change something?</p>
            <p className="mt-1">Online changes close {CUSTOMER_CHANGE_CUTOFF_HOURS} hours before your visit. Give our tiny team a call and we&apos;ll take care of it.</p>
          </div>
          <a href={PHONE_HREF} className="inline-flex items-center gap-2 font-bold text-[#635bff] hover:text-[#0a2540]">
            <Phone aria-hidden="true" className="size-4" /> {PHONE_DISPLAY}
          </a>
        </div>
      </div>
    );
  }

  const petNameField = (
    <label className="block text-xs font-bold text-[#53627a]">
      Pet name on this booking
      <Input aria-label="Pet name on this booking" value={petName} onChange={(event) => { setPetName(event.target.value); setError(""); }} placeholder="e.g. Luna" autoComplete="off" className={inputClassName} />
    </label>
  );

  return (
    <div className="mt-8">
      {noticeBanner}
      <section aria-labelledby="manage-booking-heading" className="rounded-2xl border border-[#dbe3ef] bg-white text-sm text-[#53627a]">
        <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p id="manage-booking-heading" className="font-semibold text-[#0a2540]">Need to change something?</p>
            <p className="mt-1">Reschedule or cancel online until {CUSTOMER_CHANGE_CUTOFF_HOURS} hours before your visit.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button type="button" variant="outline" aria-expanded={panel === "reschedule"} onClick={() => (panel === "reschedule" ? closePanel() : openPanel("reschedule"))} className="rounded-full border-[#dbe3ef] font-bold text-[#0a2540]">
              <CalendarClock aria-hidden="true" className="size-4" /> Reschedule
            </Button>
            <Button type="button" variant="outline" aria-expanded={panel === "cancel"} onClick={() => (panel === "cancel" ? closePanel() : openPanel("cancel"))} className="rounded-full border-[#f3c4c0] font-bold text-[#9f3f38] hover:bg-[#fff0ef] hover:text-[#9f3f38]">
              <XCircle aria-hidden="true" className="size-4" /> Cancel visit
            </Button>
          </div>
        </div>

        {panel === "reschedule" ? (
          <div className="space-y-7 border-t border-[#e6ebf1] px-5 py-6 sm:px-7">
            {error ? <Alert className="border-[#f3aaa0] bg-[#fff3f0] text-[#8f3d30]"><AlertDescription>{error}</AlertDescription></Alert> : null}

            <fieldset>
              <legend className="mb-3 font-bold text-[#0a2540]">Service</legend>
              <div className="divide-y divide-[#e6ebf1] border-y border-[#e6ebf1]">
                {packages.map((pkg) => {
                  const selected = selectedPackageId === pkg.id;
                  const current = pkg.id === packageId;
                  return (
                    <button type="button" key={pkg.id} aria-pressed={selected} onClick={() => handlePackageChange(pkg.id)} className={cn("grid w-full grid-cols-[1fr_auto] items-center gap-5 px-1 py-4 text-left", selected ? "" : "opacity-70 hover:opacity-100")}>
                      <span className="flex items-center gap-2 font-bold text-[#0a2540]">
                        <span className={cn("size-2 rounded-full", selected ? "bg-[#635bff]" : "bg-[#dbe3ef]")} />
                        {pkg.name}
                        {current ? <span className="text-xs font-semibold text-[#8898aa]">(current)</span> : null}
                      </span>
                      <span className="text-right text-xs text-[#8898aa]">
                        {/* The current service keeps the price it was booked at. */}
                        <span className="block text-sm font-bold text-[#0a2540]">{formatMoney(current ? priceCents : pkg.priceCents)}</span>
                        {pkg.durationMinutes} min
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset aria-busy={loadingSlots}>
              <legend className="mb-1 font-bold text-[#0a2540]">New arrival time</legend>
              <p className="mb-4 text-xs text-[#8898aa]">{loadingSlots ? "Checking available routes…" : `All times KST · currently ${formatSeoulDateTime(startsAt)}`}</p>
              <SlotPicker
                slots={slots}
                selectedStartsAt={selectedStartsAt}
                onSelect={(next) => { setSelectedStartsAt(next); setError(""); }}
                isLoading={loadingSlots}
                emptyMessage={slotsError || "No routes are open for this service in the next week."}
              />
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              {petNameField}
              <div className="sm:text-right">
                <p className="text-xs text-[#8898aa]">New total</p>
                <p className="text-2xl font-bold tracking-[-0.04em] text-[#0a2540]">{formatMoney(newPriceCents)}</p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" className="h-11 sm:h-9" onClick={closePanel} disabled={submitting}>Keep current visit</Button>
              <Button type="button" onClick={submitReschedule} disabled={submitting || loadingSlots || !selectedStartsAt || (!timeChanged && !packageChanged)} className="h-11 bg-[#635bff] font-bold !text-white hover:bg-[#635bff]/90 sm:h-9">
                {submitting ? "Saving…" : "Confirm change"}
              </Button>
            </div>
          </div>
        ) : null}

        {panel === "cancel" ? (
          <div className="space-y-5 border-t border-[#e6ebf1] px-5 py-6 sm:px-7">
            {error ? <Alert className="border-[#f3aaa0] bg-[#fff3f0] text-[#8f3d30]"><AlertDescription>{error}</AlertDescription></Alert> : null}
            <div>
              <p className="font-bold text-[#0a2540]">Cancel your {formatSeoulDateTime(startsAt)} visit?</p>
              <p className="mt-1">This can’t be undone. Your time slot will be released to other customers right away.</p>
            </div>
            {petNameField}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" className="h-11 sm:h-9" onClick={closePanel} disabled={submitting}>Keep visit</Button>
              <Button type="button" onClick={submitCancel} disabled={submitting} className="h-11 bg-[#9f3f38] font-bold !text-white hover:bg-[#9f3f38]/90 sm:h-9">
                {submitting ? "Cancelling…" : "Yes, cancel visit"}
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
