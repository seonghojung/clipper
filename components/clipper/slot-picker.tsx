"use client";

import { useMemo } from "react";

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

/** Open arrival times grouped by Seoul day, as a grid of toggle buttons. */
export function SlotPicker({ slots, selectedStartsAt, onSelect, isLoading, emptyMessage }: SlotPickerProps) {
  const slotGroups = useMemo(() => groupSlotsBySeoulDay(slots), [slots]);

  return (
    <div className={cn("grid gap-5 sm:grid-cols-2", isLoading && "opacity-50")}>
      {slotGroups.map((group) => (
        <div key={group.dateKey}>
          <p className="mb-2 text-sm font-bold text-[#0a2540]">{group.dateLabel}</p>
          <div className="grid grid-cols-2 gap-2">
            {group.slots.map((slot) => {
              const selected = selectedStartsAt === slot.startsAt;
              return (
                <button type="button" key={slot.startsAt} aria-pressed={selected} disabled={isLoading} onClick={() => onSelect(slot.startsAt)} className={cn("rounded-md border px-3 py-3 text-sm font-bold", selected ? "border-[#635bff] bg-[#635bff] text-white" : "border-[#dbe3ef] bg-white text-[#425466]")}>{slot.timeLabel}</button>
              );
            })}
          </div>
        </div>
      ))}
      {!isLoading && slotGroups.length === 0 ? <p className="text-sm text-[#53627a]">{emptyMessage}</p> : null}
    </div>
  );
}
