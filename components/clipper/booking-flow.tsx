"use client";

import { useRouter } from "next/navigation";
import { startTransition, useId, useRef, useState, useTransition } from "react";

// Direct imports: the @/components/ui barrel would pull Radix Select/RadioGroup
// and react-day-picker into this client bundle.
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_APARTMENT_LENGTH } from "@/lib/clipper/constants";
import { readError } from "@/lib/clipper/response";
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

const legendClassName = "text-lg font-bold tracking-[-0.025em] text-ink";
const fieldErrorClassName = "mt-1.5 text-xs font-semibold text-danger-ink";

type Field = "petName" | "petBreed" | "packageId" | "address" | "neighborhood" | "startsAt";
type FieldErrors = Partial<Record<Field, string>>;
/** In form order, so the first invalid field is the one that gets focus. */
const FIELD_ORDER: Field[] = ["petName", "petBreed", "packageId", "address", "neighborhood", "startsAt"];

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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const slotsRequest = useRef<AbortController | null>(null);
  const fieldId = useId();
  const idFor = (field: Field) => `${fieldId}-${field}`;
  const errorIdFor = (field: Field) => `${fieldId}-${field}-error`;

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
          if (data.slots.length > 0) clearFieldError("startsAt");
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

  function clearFieldError(field: Field) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  /** id, plus aria-invalid and aria-describedby while the field has an error. */
  function controlProps(field: Field) {
    return fieldErrors[field]
      ? { id: idFor(field), "aria-invalid": true, "aria-describedby": errorIdFor(field) }
      : { id: idFor(field) };
  }

  /** For a fieldset: focusable from script so validation can move focus to it. */
  function groupProps(field: Field) {
    return { id: idFor(field), tabIndex: -1, "aria-describedby": fieldErrors[field] ? errorIdFor(field) : undefined };
  }

  function fieldError(field: Field) {
    return fieldErrors[field] ? <p id={errorIdFor(field)} className={fieldErrorClassName}>{fieldErrors[field]}</p> : null;
  }

  function handlePackageChange(packageId: string) {
    setFormError("");
    clearFieldError("packageId");
    if (packageId === selectedPackageId) return;
    setSelectedPackageId(packageId);
    loadSlots(selectedNeighborhood, packageId);
  }

  function handleNeighborhoodChange(neighborhood: string) {
    clearFieldError("neighborhood");
    setSelectedNeighborhood(neighborhood);
    loadSlots(neighborhood, selectedPackageId);
  }

  async function validateAndSubmit() {
    const errors: FieldErrors = {};
    if (!petName.trim()) errors.petName = "Enter your pet’s name.";
    if (!petBreed) errors.petBreed = "Choose a breed.";
    if (!selectedPackageId) errors.packageId = "Choose a service.";
    if (!address.trim()) errors.address = "Enter the street address.";
    if (!selectedNeighborhood) errors.neighborhood = "Choose a neighborhood.";
    if (!selectedStartsAt) errors.startsAt = "Pick an arrival time.";
    setFieldErrors(errors);

    const invalid = FIELD_ORDER.filter((field) => errors[field]);
    if (invalid.length > 0) {
      setFormError(invalid.length === 1 ? "Please fix the highlighted field." : `Please fix the ${invalid.length} highlighted fields.`);
      document.getElementById(idFor(invalid[0]))?.focus();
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
      if (!response.ok) {
        setSubmitting(false);
        setFormError(await readError(response, "We couldn’t save that visit. Please try again."));
        return;
      }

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
          <p className="text-sm font-bold text-brand-ink">Book a Clipper visit</p>
          <h2 className="mt-3 text-[clamp(2.4rem,calc(1.5rem+4.5vw),5.25rem)] font-bold leading-[0.95] tracking-[-0.06em] text-ink">
            Everything your pet needs. One calm visit.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-ink-muted">Choose the pet, service, location, and time. We’ll match the route with a trusted Seoul groomer.</p>
        </div>

        {/* overflow-clip, not hidden: hidden makes this a scroll container, which breaks the sticky summary and bar. */}
        <div className="overflow-clip rounded-2xl border border-line bg-surface shadow-[0_32px_90px_rgb(38_46_77/12%)]">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-9 p-5 sm:space-y-10 sm:p-8 lg:p-10">
              {formError ? <Alert className="border-danger-line bg-danger-soft text-danger-ink"><AlertDescription>{formError}</AlertDescription></Alert> : null}

              <fieldset>
                <legend className={cn(legendClassName, "mb-4")}>1. Who are we grooming?</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-ink-muted">Pet name<Input aria-label="Pet name" {...controlProps("petName")} value={petName} onChange={(event) => { setPetName(event.target.value); clearFieldError("petName"); }} placeholder="e.g. Luna" className="mt-2 h-12 rounded-md border-line bg-surface px-4 text-base font-normal text-ink focus-visible:ring-brand aria-invalid:border-danger-ink" /></label>
                    {fieldError("petName")}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink-muted">Breed<select aria-label="Breed" {...controlProps("petBreed")} value={petBreed} onChange={(event) => { setPetBreed(event.target.value); clearFieldError("petBreed"); }} className="mt-2 h-12 w-full rounded-md border border-line bg-surface px-4 text-base font-normal text-ink outline-none focus:border-brand aria-invalid:border-danger-ink"><option value="">Choose a breed</option>{BREEDS.map((breed) => <option key={breed}>{breed}</option>)}</select></label>
                    {fieldError("petBreed")}
                  </div>
                </div>
              </fieldset>

              <fieldset {...groupProps("packageId")} className="outline-none">
                <legend className={cn(legendClassName, "mb-4")}>2. Choose a service</legend>
                {fieldError("packageId")}
                <div className="divide-y divide-line-soft border-y border-line-soft">
                  {packages.map((pkg) => {
                    const selected = selectedPackageId === pkg.id;
                    return (
                      <button type="button" key={pkg.id} aria-pressed={selected} onClick={() => handlePackageChange(pkg.id)} className={cn("grid w-full grid-cols-[1fr_auto] items-center gap-4 px-1 py-4 text-left sm:gap-5 sm:py-5", selected ? "" : "opacity-70 hover:opacity-100")}>
                        <span>
                          <span className="flex items-center gap-2 font-bold text-ink"><span className={cn("size-2 rounded-full", selected ? "bg-brand" : "bg-line")} />{pkg.name}</span>
                          <span className="mt-1 block pl-4 text-xs leading-5 text-ink-subtle">{pkg.description}</span>
                        </span>
                        <span className="text-right"><span className="block font-bold text-ink">{formatMoney(pkg.priceCents)}</span><span className="text-xs text-ink-subtle">{pkg.durationMinutes} min</span></span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className={cn(legendClassName, "mb-4")}>3. Where should we arrive?</legend>
                <div className="grid gap-3 sm:grid-cols-[1.25fr_0.75fr]">
                  <div>
                    <Input aria-label="Street address" {...controlProps("address")} value={address} onChange={(event) => { setAddress(event.target.value); clearFieldError("address"); }} placeholder="Street address" className="h-12 rounded-md border-line bg-surface px-4 focus-visible:ring-brand aria-invalid:border-danger-ink" />
                    {fieldError("address")}
                  </div>
                  <div>
                    <select aria-label="Neighborhood" {...controlProps("neighborhood")} value={selectedNeighborhood} onChange={(event) => handleNeighborhoodChange(event.target.value)} className="h-12 w-full rounded-md border border-line bg-surface px-4 text-base outline-none sm:text-sm aria-invalid:border-danger-ink"><option value="">Neighborhood</option>{neighborhoods.map((neighborhood) => <option key={neighborhood} value={neighborhood}>{neighborhood}</option>)}</select>
                    {fieldError("neighborhood")}
                  </div>
                </div>
                <Input aria-label="Apartment, floor, or gate code" value={apartment} onChange={(event) => setApartment(event.target.value)} maxLength={MAX_APARTMENT_LENGTH} placeholder="Apartment, floor, or gate code (optional)" className="mt-3 h-11 rounded-md border-line bg-surface px-4" />
              </fieldset>

              <fieldset aria-busy={isLoadingSlots} {...groupProps("startsAt")} className="outline-none">
                <legend className={cn(legendClassName, "mb-1")}>4. Pick an arrival time</legend>
                <p className="mb-4 text-xs text-ink-subtle">{isLoadingSlots ? "Checking available routes…" : "All times KST · matched against live groomer routes"}</p>
                {fieldErrors.startsAt ? <p id={errorIdFor("startsAt")} className={cn(fieldErrorClassName, "-mt-2 mb-4")}>{fieldErrors.startsAt}</p> : null}
                <SlotPicker
                  slots={slots}
                  selectedStartsAt={selectedStartsAt}
                  onSelect={(startsAt) => { setSelectedStartsAt(startsAt); setFormError(""); clearFieldError("startsAt"); }}
                  isLoading={isLoadingSlots}
                  emptyMessage={slotsError || (selectedNeighborhood ? "No routes are open for this neighborhood in the next week." : "Choose a neighborhood to see open times.")}
                />
              </fieldset>
            </div>

            <aside className="border-t border-line-soft bg-canvas p-5 sm:p-7 lg:border-l lg:border-t-0">
              <div className="lg:sticky lg:top-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-subtle">Visit summary</p>
                <p className="mt-5 text-2xl font-bold tracking-[-0.04em] text-ink">{petName || "Your pet"}</p>
                <p className="mt-1 text-sm text-ink-muted">{selectedPackage?.name ?? "Choose a service"}</p>
                <dl className="mt-7 space-y-4 border-y border-line py-5 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-ink-subtle">Arrival</dt><dd className="text-right font-semibold text-ink">{formatSeoulDateTime(selectedStartsAt, "Not selected")}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-subtle">Duration</dt><dd className="font-semibold text-ink">{durationMinutes} min</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-subtle">Neighborhood</dt><dd className="font-semibold text-ink">{selectedNeighborhood || "Not selected"}</dd></div>
                </dl>
                <div className="my-6 flex items-end justify-between"><span className="text-sm font-semibold text-ink-muted">Total</span><span className="text-3xl font-bold tracking-[-0.05em] text-ink">{formatMoney(totalPrice)}</span></div>
                <Button type="button" onClick={validateAndSubmit} disabled={submitting || isLoadingSlots} className="hidden h-12 w-full rounded-md bg-brand text-sm font-bold !text-white shadow-none hover:bg-brand/90 lg:inline-flex">{submitting ? "Saving your spot…" : "Confirm visit →"}</Button>
                <p className="text-center lg:mt-3 text-[0.68rem] leading-5 text-ink-subtle">No charge until your groomer is confirmed.</p>
              </div>
            </aside>
          </div>

          {/* Phones and tablets: keep the total and confirm button in reach while scrolling the form. */}
          <div className="sticky bottom-0 z-10 border-t border-line-soft bg-surface/95 px-5 py-3 backdrop-blur sm:px-8 lg:hidden">
            {formError ? <p role="alert" className="mb-2 text-xs font-semibold text-danger-ink">{formError}</p> : null}
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-xs text-ink-muted">{formatSeoulDateTime(selectedStartsAt, "Pick an arrival time")}</p>
                <p className="text-xl font-bold tracking-[-0.04em] text-ink">{formatMoney(totalPrice)}</p>
              </div>
              <Button type="button" onClick={validateAndSubmit} disabled={submitting || isLoadingSlots} className="h-12 shrink-0 rounded-md bg-brand px-5 text-sm font-bold !text-white shadow-none hover:bg-brand/90">{submitting ? "Saving…" : "Confirm visit →"}</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
