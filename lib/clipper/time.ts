// Business times are Seoul local time. Korea has no daylight saving time,
// so a fixed +09:00 offset is exact.
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const SEOUL_TIME_ZONE = "Asia/Seoul";

type SeoulParts = {
  /** YYYY-MM-DD in Seoul. */
  dateKey: string;
  year: number;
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
    year: shifted.getUTCFullYear(),
    weekday: shifted.getUTCDay(),
    time: iso.slice(11, 16),
  };
}

/** Builds the instant for a Seoul wall-clock date (YYYY-MM-DD) and time (HH:mm). */
export function seoulDate(dateKey: string, time: string): Date {
  return new Date(`${dateKey}T${time}:00+09:00`);
}

/** 0 (Sunday) – 6 (Saturday) for a Seoul date key. */
export function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay();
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

/** Locale for every date, time, money and duration string the app shows. */
const LOCALE = "en-US";

const seoul = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: SEOUL_TIME_ZONE, ...options });

const DAY_OPTIONS = { weekday: "short", month: "short", day: "numeric" } as const;
const TIME_OPTIONS = { hour: "numeric", minute: "2-digit" } as const;

const dayFormatter = seoul(DAY_OPTIONS);
const weekdayShortFormatter = seoul({ weekday: "short" });
const monthDayFormatter = seoul({ month: "short", day: "numeric" });
const longDateFormatter = seoul({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
const weekdayMonthDayFormatter = seoul({ weekday: "long", month: "long", day: "numeric" });
const timeFormatter = seoul(TIME_OPTIONS);
const dateTimeFormatter = seoul({ ...DAY_OPTIONS, ...TIME_OPTIONS });
const dateTimeWithYearFormatter = seoul({ ...DAY_OPTIONS, year: "numeric", ...TIME_OPTIONS });

function withFallback(format: (date: Date) => string) {
  return (value: DateInput, fallback = ""): string => {
    const date = toDate(value);
    return date ? format(date) : fallback;
  };
}

/** "Fri, Aug 21" */
export const formatSeoulDay = withFallback((date) => dayFormatter.format(date));

/** "Fri" */
export const formatSeoulWeekdayShort = withFallback((date) => weekdayShortFormatter.format(date));

/** "Aug 21" */
export const formatSeoulMonthDay = withFallback((date) => monthDayFormatter.format(date));

/** "Friday, August 21, 2026" */
export const formatSeoulLongDate = withFallback((date) => longDateFormatter.format(date));

/** "Friday, August 21" */
export const formatSeoulWeekdayDate = withFallback((date) => weekdayMonthDayFormatter.format(date));

/** "10:00 AM" */
export const formatSeoulTime = withFallback((date) => timeFormatter.format(date));

/** "Fri, Aug 21, 10:00 AM"; the year is added when it isn't the current Seoul year. */
export const formatSeoulDateTime = withFallback((date) => {
  const sameYear = seoulParts(date).year === seoulParts(new Date()).year;
  return (sameYear ? dateTimeFormatter : dateTimeWithYearFormatter).format(date);
});

/** "10:00 – 11:30 AM", or the fallback when either end is missing. */
export function formatSeoulTimeRange(start: DateInput, end: DateInput, fallback = ""): string {
  const startDate = toDate(start);
  const endDate = toDate(end);
  return startDate && endDate ? timeFormatter.formatRange(startDate, endDate) : fallback;
}

const moneyFormatter = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "KRW" });

/**
 * "₩95,000". Despite the `priceCents` name used across the schema, amounts are whole won: KRW has
 * no minor unit, so 95000 is ₩95,000. Never divide by 100.
 */
export function formatMoney(cents: number | null | undefined, fallback = ""): string {
  return typeof cents === "number" ? moneyFormatter.format(cents) : fallback;
}

const durationFormatter = new Intl.NumberFormat(LOCALE, { style: "unit", unit: "minute", unitDisplay: "short" });

/** "90 min" */
export function formatDuration(minutes: number | null | undefined, fallback = ""): string {
  return typeof minutes === "number" ? durationFormatter.format(minutes) : fallback;
}
