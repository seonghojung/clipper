"use client";

import { useRouter } from "next/navigation";
import { startTransition, useRef, useState, useTransition } from "react";

// Direct imports: the @/components/ui barrel would pull Radix Select/RadioGroup
// and react-day-picker into this client bundle.
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_APARTMENT_LENGTH } from "@/lib/clipper/constants";
import { formatMoney, formatSeoulDateTime } from "@/lib/clipper/time";
import type { AvailableSlot, GroomingPackage } from "@/lib/clipper/types";
import { cn } from "@/lib/utils";

import { SlotPicker } from "./slot-picker";

export type BookingFlowData = {
  packages: GroomingPackage[];
  neighborhoods: string[];
  initialPackageId: string;
  initialNeighborhood: string;
  initialSlots: AvailableSlot[];
};

const BREEDS = [
  "Golden Retriever",
  "Labrador Retriever",
  "French Bulldog",
  "German Shepherd",
  "Poodle",
  "Miniature Poodle",
  "Pomeranian",
  "Shiba Inu",
  "Welsh Corgi",
  "Yorkshire Terrier",
  "Maltese",
  "Bichon Frise",
  "Shih Tzu",
  "Chihuahua",
  "Mixed Breed",
];

const legendClassName = "text-lg font-bold tracking-[-0.025em] text-[#0a2540]";

export function BookingFlow({
  sectionId = "book",
  packages,
  neighborhoods,
  initialPackageId,
  initialNeighborhood,
  initialSlots,
}: BookingFlowData & { sectionId?: string }) {
  const router = useRouter();
  const [petName, setPetName] = useState("Luna");
  const [petBreed, setPetBreed] = useState("Miniature Poodle");
  const [selectedPackageId, setSelectedPackageId] = useState(initialPackageId);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState(initialNeighborhood);
  const [address, setAddress] = useState("42 Itaewon-ro 27ga-gil");
  const [apartment, setApartment] = useState("");
  const [slots, setSlots] = useState(initialSlots);
  const [selectedStartsAt, setSelectedStartsAt] = useState(initialSlots[0]?.startsAt ?? "");
  const [slotsError, setSlotsError] = useState("");
  const [isLoadingSlots, startSlotsTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const slotsRequest = useRef<AbortController | null>(null);

  // Derived during render: no extra state or effect needed.
  const selectedPackage = packages.find((pkg) => pkg.id === selectedPackageId);
  const totalPrice = selectedPackage?.priceCents ?? 0;
  const durationMinutes = selectedPackage?.durationMinutes ?? 0;

  function loadSlots(neighborhood: string, packageId: string) {
    slotsRequest.current?.abort();
    setSlotsError("");

    if (!neighborhood || !packageId) {
      slotsRequest.current = null;
      setSlots([]);
      setSelectedStartsAt("");
      return;
    }

    const controller = new AbortController();
    slotsRequest.current = controller;
    startSlotsTransition(async () => {
      try {
        const query = new URLSearchParams({ neighborhood, packageId });
        const response = await fetch(`/api/booking-slots?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load booking slots");
        const data = (await response.json()) as { slots: AvailableSlot[] };
        if (controller.signal.aborted) return;
        startTransition(() => {
          setSlots(data.slots);
          setSelectedStartsAt(data.slots[0]?.startsAt ?? "");
        });
      } catch {
        if (controller.signal.aborted) return;
        startTransition(() => {
          setSlots([]);
          setSelectedStartsAt("");
          setSlotsError("We couldn’t check available times. Please try again.");
        });
      }
    });
  }

  function handlePackageChange(packageId: string) {
    setFormError("");
    if (packageId === selectedPackageId) return;
    setSelectedPackageId(packageId);
    loadSlots(selectedNeighborhood, packageId);
  }

  function handleNeighborhoodChange(neighborhood: string) {
    setSelectedNeighborhood(neighborhood);
    loadSlots(neighborhood, selectedPackageId);
  }

  async function validateAndSubmit() {
    if (!petName.trim() || !petBreed || !selectedPackageId || !selectedNeighborhood || !address.trim() || !selectedStartsAt) {
      setFormError("Please complete each step before booking your Clipper visit.");
      return;
    }
    setSubmitting(true);
    setFormError("");

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petName: petName.trim(),
          petBreed,
          packageId: selectedPackageId,
          neighborhood: selectedNeighborhood,
          address: address.trim(),
          apartment: apartment.trim(),
          startsAt: selectedStartsAt,
        }),
      });

      if (response.status === 409) {
        setSubmitting(false);
        setFormError("That time was just taken. We’ve refreshed the open times—please pick another.");
        loadSlots(selectedNeighborhood, selectedPackageId);
        return;
      }
      if (!response.ok) throw new Error("Could not create booking");

      const data = (await response.json()) as { reference?: string };
      if (!data.reference) throw new Error("Booking reference missing");
      // Stay in the "submitting" state until the confirmation page renders.
      router.push(`/appointments/${encodeURIComponent(data.reference)}`);
    } catch {
      setSubmitting(false);
      setFormError("We couldn’t save that visit. Please check your details and try again.");
    }
  }

  return (
    <section id={sectionId} className="clipper-booking clipper-booking--prism scroll-mt-5">
      <div className="mx-auto max-w-7xl px-5 pb-24 sm:px-8 lg:px-12">
        <div className="mb-8 max-w-3xl pt-2 sm:mb-10">
          <p className="text-sm font-bold text-[#635bff]">Book a Clipper visit</p>
          <h2 className="mt-3 text-[clamp(2.4rem,calc(1.5rem+4.5vw),5.25rem)] font-bold leading-[0.95] tracking-[-0.06em] text-[#0a2540]">
            Everything your pet needs. One calm visit.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#53627a]">Choose the pet, service, location, and time. We’ll match the route with a trusted Seoul groomer.</p>
        </div>

        {/* overflow-clip, not hidden: hidden makes this a scroll container, which breaks the sticky summary and bar. */}
        <div className="overflow-clip rounded-2xl border border-[#dbe3ef] bg-white shadow-[0_32px_90px_rgb(38_46_77/12%)]">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-9 p-5 sm:space-y-10 sm:p-8 lg:p-10">
              {formError ? <Alert className="border-[#f3aaa0] bg-[#fff3f0] text-[#8f3d30]"><AlertDescription>{formError}</AlertDescription></Alert> : null}

              <fieldset>
                <legend className={cn(legendClassName, "mb-4")}>1. Who are we grooming?</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold text-[#53627a]">Pet name<Input aria-label="Pet name" value={petName} onChange={(event) => setPetName(event.target.value)} placeholder="e.g. Luna" className="mt-2 h-12 rounded-md border-[#dbe3ef] bg-white px-4 text-base font-normal text-[#0a2540] focus-visible:ring-[#635bff]" /></label>
                  <label className="text-xs font-bold text-[#53627a]">Breed<select aria-label="Breed" value={petBreed} onChange={(event) => setPetBreed(event.target.value)} className="mt-2 h-12 w-full rounded-md border border-[#dbe3ef] bg-white px-4 text-base font-normal text-[#0a2540] outline-none focus:border-[#635bff]"><option value="">Choose a breed</option>{BREEDS.map((breed) => <option key={breed}>{breed}</option>)}</select></label>
                </div>
              </fieldset>

              <fieldset>
                <legend className={cn(legendClassName, "mb-4")}>2. Choose a service</legend>
                <div className="divide-y divide-[#e6ebf1] border-y border-[#e6ebf1]">
                  {packages.map((pkg) => {
                    const selected = selectedPackageId === pkg.id;
                    return (
                      <button type="button" key={pkg.id} aria-pressed={selected} onClick={() => handlePackageChange(pkg.id)} className={cn("grid w-full grid-cols-[1fr_auto] items-center gap-4 px-1 py-4 text-left sm:gap-5 sm:py-5", selected ? "" : "opacity-70 hover:opacity-100")}>
                        <span>
                          <span className="flex items-center gap-2 font-bold text-[#0a2540]"><span className={cn("size-2 rounded-full", selected ? "bg-[#635bff]" : "bg-[#dbe3ef]")} />{pkg.name}</span>
                          <span className="mt-1 block pl-4 text-xs leading-5 text-[#8898aa]">{pkg.description}</span>
                        </span>
                        <span className="text-right"><span className="block font-bold text-[#0a2540]">{formatMoney(pkg.priceCents)}</span><span className="text-xs text-[#8898aa]">{pkg.durationMinutes} min</span></span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className={cn(legendClassName, "mb-4")}>3. Where should we arrive?</legend>
                <div className="grid gap-3 sm:grid-cols-[1.25fr_0.75fr]">
                  <Input aria-label="Street address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street address" className="h-12 rounded-md border-[#dbe3ef] bg-white px-4 focus-visible:ring-[#705cf6]" />
                  <select aria-label="Neighborhood" value={selectedNeighborhood} onChange={(event) => handleNeighborhoodChange(event.target.value)} className="h-12 rounded-md border border-[#dbe3ef] bg-white px-4 text-base outline-none sm:text-sm"><option value="">Neighborhood</option>{neighborhoods.map((neighborhood) => <option key={neighborhood} value={neighborhood}>{neighborhood}</option>)}</select>
                </div>
                <Input aria-label="Apartment, floor, or gate code" value={apartment} onChange={(event) => setApartment(event.target.value)} maxLength={MAX_APARTMENT_LENGTH} placeholder="Apartment, floor, or gate code (optional)" className="mt-3 h-11 rounded-md border-[#dbe3ef] bg-white px-4" />
              </fieldset>

              <fieldset aria-busy={isLoadingSlots}>
                <legend className={cn(legendClassName, "mb-1")}>4. Pick an arrival time</legend>
                <p className="mb-4 text-xs text-[#8898aa]">{isLoadingSlots ? "Checking available routes…" : "All times KST · matched against live groomer routes"}</p>
                <SlotPicker
                  slots={slots}
                  selectedStartsAt={selectedStartsAt}
                  onSelect={(startsAt) => { setSelectedStartsAt(startsAt); setFormError(""); }}
                  isLoading={isLoadingSlots}
                  emptyMessage={slotsError || (selectedNeighborhood ? "No routes are open for this neighborhood in the next week." : "Choose a neighborhood to see open times.")}
                />
              </fieldset>
            </div>

            <aside className="border-t border-[#e6ebf1] bg-[#f7f9fc] p-5 sm:p-7 lg:border-l lg:border-t-0">
              <div className="lg:sticky lg:top-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8898aa]">Visit summary</p>
                <p className="mt-5 text-2xl font-bold tracking-[-0.04em] text-[#0a2540]">{petName || "Your pet"}</p>
                <p className="mt-1 text-sm text-[#53627a]">{selectedPackage?.name ?? "Choose a service"}</p>
                <dl className="mt-7 space-y-4 border-y border-[#dbe3ef] py-5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-[#8898aa]">Arrival</dt><dd className="text-right font-semibold text-[#0a2540]">{formatSeoulDateTime(selectedStartsAt, "Not selected")}</dd></div>
                  <div className="flex justify-between"><dt className="text-[#8898aa]">Duration</dt><dd className="font-semibold text-[#0a2540]">{durationMinutes} min</dd></div>
                  <div className="flex justify-between"><dt className="text-[#8898aa]">Neighborhood</dt><dd className="font-semibold text-[#0a2540]">{selectedNeighborhood || "Not selected"}</dd></div>
                </dl>
                <div className="my-6 flex items-end justify-between"><span className="text-sm font-semibold text-[#53627a]">Total</span><span className="text-3xl font-bold tracking-[-0.05em] text-[#0a2540]">{formatMoney(totalPrice)}</span></div>
                <Button type="button" onClick={validateAndSubmit} disabled={submitting || isLoadingSlots || !selectedStartsAt} className="hidden h-12 w-full rounded-md bg-[#635bff] text-sm font-bold !text-white shadow-none hover:bg-[#635bff]/90 lg:inline-flex">{submitting ? "Saving your spot…" : "Confirm visit →"}</Button>
                <p className="text-center lg:mt-3 text-[0.68rem] leading-5 text-[#8898aa]">No charge until your groomer is confirmed.</p>
              </div>
            </aside>
          </div>

          {/* Phones and tablets: keep the total and confirm button in reach while scrolling the form. */}
          <div className="sticky bottom-0 z-10 border-t border-[#e6ebf1] bg-white/95 px-5 py-3 backdrop-blur sm:px-8 lg:hidden">
            {formError ? <p role="alert" className="mb-2 text-xs font-semibold text-[#8f3d30]">{formError}</p> : null}
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-xs text-[#53627a]">{formatSeoulDateTime(selectedStartsAt, "Pick an arrival time")}</p>
                <p className="text-xl font-bold tracking-[-0.04em] text-[#0a2540]">{formatMoney(totalPrice)}</p>
              </div>
              <Button type="button" onClick={validateAndSubmit} disabled={submitting || isLoadingSlots || !selectedStartsAt} className="h-12 shrink-0 rounded-md bg-[#635bff] px-5 text-sm font-bold !text-white shadow-none hover:bg-[#635bff]/90">{submitting ? "Saving…" : "Confirm visit →"}</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
