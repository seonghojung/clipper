// Business times are Seoul local time. Korea has no daylight saving time,
// so a fixed +09:00 offset is exact.
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const SEOUL_TIME_ZONE = "Asia/Seoul";

export type SeoulParts = {
  /** YYYY-MM-DD in Seoul. */
  dateKey: string;
  /** 0 (Sunday) – 6 (Saturday) in Seoul. */
  weekday: number;
  /** HH:mm in Seoul. */
  time: string;
};

export function seoulParts(date: Date): SeoulParts {
  const shifted = new Date(date.getTime() + SEOUL_OFFSET_MS);
  const iso = shifted.toISOString();
  return {
    dateKey: iso.slice(0, 10),
    weekday: shifted.getUTCDay(),
    time: iso.slice(11, 16),
  };
}

/** Builds the instant for a Seoul wall-clock date (YYYY-MM-DD) and time (HH:mm). */
export function seoulDate(dateKey: string, time: string): Date {
  return new Date(`${dateKey}T${time}:00+09:00`);
}

/** Adds whole days to a Seoul date key. */
export function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type DateInput = Date | number | string | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const dayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: SEOUL_TIME_ZONE, weekday: "short", month: "short", day: "numeric" });
const longDateFormatter = new Intl.DateTimeFormat("en-US", { timeZone: SEOUL_TIME_ZONE, weekday: "long", month: "long", day: "numeric", year: "numeric" });
const weekdayMonthDayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: SEOUL_TIME_ZONE, weekday: "long", month: "long", day: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("en-US", { timeZone: SEOUL_TIME_ZONE, hour: "numeric", minute: "2-digit" });

/** "Fri, Aug 21" */
export function formatSeoulDay(value: DateInput, fallback = ""): string {
  const date = toDate(value);
  return date ? dayFormatter.format(date) : fallback;
}

/** "Friday, August 21, 2026" */
export function formatSeoulLongDate(value: DateInput, fallback = ""): string {
  const date = toDate(value);
  return date ? longDateFormatter.format(date) : fallback;
}

/** "Friday, August 21" */
export function formatSeoulWeekdayDate(value: DateInput, fallback = ""): string {
  const date = toDate(value);
  return date ? weekdayMonthDayFormatter.format(date) : fallback;
}

/** "10:00 AM" */
export function formatSeoulTime(value: DateInput, fallback = ""): string {
  const date = toDate(value);
  return date ? timeFormatter.format(date) : fallback;
}

/** "Fri, Aug 21 · 10:00 AM" */
export function formatSeoulDateTime(value: DateInput, fallback = ""): string {
  const date = toDate(value);
  return date ? `${dayFormatter.format(date)} · ${timeFormatter.format(date)}` : fallback;
}

export function formatMoney(cents: number): string {
  return `₩${cents.toLocaleString("ko-KR")}`;
}
