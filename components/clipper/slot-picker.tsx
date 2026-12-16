"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";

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
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const baseId = useId();
  const tabId = (dateKey: string) => `${baseId}-tab-${dateKey}`;
  const panelId = (dateKey: string) => `${baseId}-panel-${dateKey}`;
  const hasTabs = slotGroups.length > 1;

  // Derived during render: the tapped day if it still has slots, else the selected slot's day, else the first.
  const selectedDay = selectedStartsAt ? seoulParts(new Date(selectedStartsAt)).dateKey : null;
  const hasDay = (dateKey: string | null) => slotGroups.some((group) => group.dateKey === dateKey);
  const visibleDay = hasDay(activeDay) ? activeDay : hasDay(selectedDay) ? selectedDay : (slotGroups[0]?.dateKey ?? null);

  // WAI-ARIA tabs: arrow keys, Home and End move between days and show the focused one.
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = slotGroups.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    const { dateKey } = slotGroups[next];
    setActiveDay(dateKey);
    document.getElementById(tabId(dateKey))?.focus();
  }

  return (
    <div className={cn(isLoading && "opacity-50")}>
      {/* contain:inline-size keeps the strip from widening its parent (fieldsets size to min-content). */}
      {hasTabs ? (
        <div role="tablist" aria-label="Day" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [contain:inline-size] sm:hidden">
          {slotGroups.map((group, index) => {
            const active = group.dateKey === visibleDay;
            const [weekday, monthDay] = group.dateLabel.split(", ");
            return (
              <button type="button" role="tab" key={group.dateKey} id={tabId(group.dateKey)} aria-selected={active} aria-controls={panelId(group.dateKey)} tabIndex={active ? 0 : -1} disabled={isLoading} onClick={() => setActiveDay(group.dateKey)} onKeyDown={(event) => handleTabKeyDown(event, index)} className={cn("relative flex min-w-[4.25rem] shrink-0 flex-col items-center rounded-lg border px-3 py-2 text-xs font-bold", active ? "border-navy bg-navy text-white" : "border-line bg-surface text-ink-body")}>
                <span className={active ? "text-[#adbdcc]" : "text-ink-subtle"}>{weekday}</span>
                <span className="mt-0.5 text-sm">{monthDay}</span>
                {group.dateKey === selectedDay ? <><span aria-hidden="true" className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand" /><span className="sr-only">, has your selected time</span></> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {slotGroups.map((group) => (
          <div
            key={group.dateKey}
            {...(hasTabs ? { role: "tabpanel", id: panelId(group.dateKey), "aria-labelledby": tabId(group.dateKey) } : {})}
            className={cn(group.dateKey !== visibleDay && "hidden sm:block")}
          >
            <p className={cn("mb-2 text-sm font-bold text-ink", slotGroups.length > 1 && "sr-only sm:not-sr-only")}>{group.dateLabel}</p>
            <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3 sm:grid-cols-2">
              {group.slots.map((slot) => {
                const selected = selectedStartsAt === slot.startsAt;
                return (
                  <button type="button" key={slot.startsAt} aria-pressed={selected} disabled={isLoading} onClick={() => onSelect(slot.startsAt)} className={cn("rounded-md border px-2 py-3 text-sm font-bold sm:px-3", selected ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink-body")}>{slot.timeLabel}</button>
                );
              })}
            </div>
          </div>
        ))}
        {!isLoading && slotGroups.length === 0 ? <p className="text-sm text-ink-muted">{emptyMessage}</p> : null}
      </div>
    </div>
  );
}
