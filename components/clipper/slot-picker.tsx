"use client";

import { useId, useMemo, useState } from "react";

import { formatSeoulDay, formatSeoulTime, seoulParts } from "@/lib/clipper/time";
import type { AvailableSlot } from "@/lib/clipper/types";
import { cn } from "@/lib/utils";

type SlotGroup = {
  dateKey: string;
  dateLabel: string;
  slots: { startsAt: string; timeLabel: string }[];
};

function groupSlotsBySeoulDay(slots: AvailableSlot[]): SlotGroup[] {
  const groups = new Map<string, SlotGroup>();
  for (const slot of slots) {
    const date = new Date(slot.startsAt);
    const { dateKey } = seoulParts(date);
    let group = groups.get(dateKey);
    if (!group) {
      group = { dateKey, dateLabel: formatSeoulDay(date), slots: [] };
      groups.set(dateKey, group);
    }
    group.slots.push({ startsAt: slot.startsAt, timeLabel: formatSeoulTime(date) });
  }
  return [...groups.values()];
}

type SlotPickerProps = {
  slots: AvailableSlot[];
  selectedStartsAt: string;
  onSelect: (startsAt: string) => void;
  isLoading: boolean;
  /** Shown when there are no slots and nothing is loading. */
  emptyMessage: string;
};

/**
 * Open arrival times grouped by Seoul day. From `sm` up every day is shown as a grid; on phones a
 * scrollable day strip shows one day at a time, so the list doesn't run for screens.
 */
export function SlotPicker({ slots, selectedStartsAt, onSelect, isLoading, emptyMessage }: SlotPickerProps) {
  const slotGroups = useMemo(() => groupSlotsBySeoulDay(slots), [slots]);
  // One radio group across every day: one Tab stop, arrow keys move between times.
  const radioName = useId();
  const [activeDay, setActiveDay] = useState<string | null>(null);

  // Derived during render: the tapped day if it still has slots, else the selected slot's day, else the first.
  const selectedDay = selectedStartsAt ? seoulParts(new Date(selectedStartsAt)).dateKey : null;
  const hasDay = (dateKey: string | null) => slotGroups.some((group) => group.dateKey === dateKey);
  const visibleDay = hasDay(activeDay) ? activeDay : hasDay(selectedDay) ? selectedDay : (slotGroups[0]?.dateKey ?? null);

  return (
    <div className={cn(isLoading && "opacity-50")}>
      {/* contain:inline-size keeps the strip from widening its parent (fieldsets size to min-content). */}
      {slotGroups.length > 1 ? (
        <div role="tablist" aria-label="Day" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [contain:inline-size] sm:hidden">
          {slotGroups.map((group) => {
            const active = group.dateKey === visibleDay;
            const [weekday, monthDay] = group.dateLabel.split(", ");
            return (
              <button type="button" role="tab" key={group.dateKey} aria-selected={active} disabled={isLoading} onClick={() => setActiveDay(group.dateKey)} className={cn("relative flex min-w-[4.25rem] shrink-0 flex-col items-center rounded-lg border px-3 py-2 text-xs font-bold", active ? "border-navy bg-navy text-white" : "border-line bg-surface text-ink-body")}>
                <span className={active ? "text-[#adbdcc]" : "text-ink-subtle"}>{weekday}</span>
                <span className="mt-0.5 text-sm">{monthDay}</span>
                {group.dateKey === selectedDay ? <span aria-label="has your selected time" className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {slotGroups.map((group) => (
          // A fieldset per day, so each time is read with its day ("Fri, Dec 18, 10:00 AM").
          <fieldset key={group.dateKey} className={cn("min-w-0", group.dateKey !== visibleDay && "hidden sm:block")}>
            <legend className={cn("mb-2 text-sm font-bold text-ink", slotGroups.length > 1 && "sr-only sm:not-sr-only")}>{group.dateLabel}</legend>
            <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-2">
              {group.slots.map((slot) => {
                const selected = selectedStartsAt === slot.startsAt;
                return (
                  <label key={slot.startsAt} className={cn("relative cursor-pointer rounded-md border px-2 py-3 text-center text-sm font-bold sm:px-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2", selected ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink-body", isLoading && "cursor-default")}>
                    <input type="radio" name={radioName} value={slot.startsAt} checked={selected} disabled={isLoading} onChange={() => onSelect(slot.startsAt)} className="sr-only" />
                    {slot.timeLabel}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        {!isLoading && slotGroups.length === 0 ? <p className="text-sm text-ink-muted">{emptyMessage}</p> : null}
      </div>
    </div>
  );
}
