import {
  and,
  desc,
  eq,
  getTableColumns,
  gt,
  lt,
  ne,
  notExists,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import {
  appointments,
  groomerSchedules,
  groomerServiceAreas,
  groomers,
  groomingPackages,
} from "@/db/schema";

import type { Appointment, GroomingPackage } from "@/db/schema";

import { CUSTOMER_CHANGE_CUTOFF_HOURS } from "./constants";
import { getDatabase } from "./db";
import { addDays, seoulDate, seoulParts, weekdayOf } from "./time";
import type {
  AppointmentDetails,
  AvailableSlot,
  BookingOption,
} from "./types";

export const DEFAULT_PACKAGE_ID = "pkg_full_groom";
export const DEFAULT_NEIGHBORHOOD = "Itaewon";

const SLOT_WINDOW_DAYS = 7;
const SLOT_STEP_MS = 60 * 60 * 1000;

export async function getBookingOptions(): Promise<BookingOption> {
  const db = getDatabase();

  const [packageRows, neighborhoodRows] = await db.batch([
    db.select().from(groomingPackages),
    db
      .select({ neighborhood: groomerServiceAreas.neighborhood })
      .from(groomerServiceAreas),
  ]);

  const neighborhoods = [
    ...new Set(neighborhoodRows.map((row) => row.neighborhood)),
  ].sort();

  return {
    packages: packageRows,
    neighborhoods,
  };
}

export async function getAppointmentByReference(
  reference: string,
): Promise<AppointmentDetails | null> {
  const db = getDatabase();
  const rows = await db
    .select({
      appointment: appointments,
      groomer: groomers,
      groomingPackage: groomingPackages,
    })
    .from(appointments)
    .leftJoin(groomers, eq(appointments.groomerId, groomers.id))
    .innerJoin(
      groomingPackages,
      eq(appointments.packageId, groomingPackages.id),
    )
    .where(eq(appointments.bookingReference, reference))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    ...row.appointment,
    reference: row.appointment.bookingReference,
    pet: { name: row.appointment.petName, breed: row.appointment.petBreed },
    groomer: row.groomer,
    package: row.groomingPackage,
    startsAt: row.appointment.startsAt.toISOString(),
    endsAt: row.appointment.endsAt.toISOString(),
    createdAt: row.appointment.createdAt.toISOString(),
    updatedAt: row.appointment.updatedAt.toISOString(),
  };
}

export async function getAppointments(): Promise<AppointmentDetails[]> {
  const db = getDatabase();
  const rows = await db
    .select({
      appointment: appointments,
      groomer: groomers,
      groomingPackage: groomingPackages,
    })
    .from(appointments)
    .leftJoin(groomers, eq(appointments.groomerId, groomers.id))
    .innerJoin(groomingPackages, eq(appointments.packageId, groomingPackages.id))
    .orderBy(desc(appointments.startsAt));

  return rows.map((row) => ({
    ...row.appointment,
    reference: row.appointment.bookingReference,
    pet: { name: row.appointment.petName, breed: row.appointment.petBreed },
    groomer: row.groomer,
    package: row.groomingPackage,
    startsAt: row.appointment.startsAt.toISOString(),
    endsAt: row.appointment.endsAt.toISOString(),
    createdAt: row.appointment.createdAt.toISOString(),
    updatedAt: row.appointment.updatedAt.toISOString(),
  }));
}

/** The Seoul day `now` falls on and the end of the last bookable day. */
function bookingWindow(now: Date) {
  const today = seoulParts(now).dateKey;
  return { today, end: seoulDate(addDays(today, SLOT_WINDOW_DAYS), "00:00") };
}

/** Whether `startsAt` lies in the range `getAvailableSlots` offers: after now, within the window. */
export function isWithinBookingWindow(startsAt: Date, now: Date = new Date()): boolean {
  return startsAt > now && startsAt < bookingWindow(now).end;
}

/** Active schedules of groomers serving `neighborhood`, optionally for one weekday. */
function neighborhoodSchedules(neighborhood: string, weekday?: number) {
  return getDatabase()
    .select({
      groomerId: groomerSchedules.groomerId,
      weekday: groomerSchedules.weekday,
      startTime: groomerSchedules.startTime,
      endTime: groomerSchedules.endTime,
    })
    .from(groomerSchedules)
    .innerJoin(groomers, eq(groomers.id, groomerSchedules.groomerId))
    .innerJoin(
      groomerServiceAreas,
      eq(groomerServiceAreas.groomerId, groomerSchedules.groomerId),
    )
    .where(
      and(
        eq(groomers.active, true),
        eq(groomerServiceAreas.neighborhood, neighborhood),
        eq(groomerSchedules.available, true),
        weekday === undefined ? undefined : eq(groomerSchedules.weekday, weekday),
      ),
    );
}

function packageById(packageId: string) {
  return getDatabase()
    .select()
    .from(groomingPackages)
    .where(eq(groomingPackages.id, packageId))
    .limit(1);
}

/** Non-cancelled bookings (in any neighborhood) overlapping [start, end) of groomers who serve `neighborhood`. */
function neighborhoodGroomerBookings(
  neighborhood: string,
  start: Date,
  end: Date,
  excludeAppointmentId?: string,
) {
  return getDatabase()
    .select({
      groomerId: appointments.groomerId,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
    })
    .from(appointments)
    .innerJoin(
      groomerServiceAreas,
      eq(groomerServiceAreas.groomerId, appointments.groomerId),
    )
    .where(
      and(
        eq(groomerServiceAreas.neighborhood, neighborhood),
        activeAppointmentOverlaps(start, end, excludeAppointmentId),
      ),
    );
}

type BusyInterval = { start: number; end: number };

function busyByGroomer(
  bookings: { groomerId: string | null; startsAt: Date; endsAt: Date }[],
): Map<string, BusyInterval[]> {
  const busy = new Map<string, BusyInterval[]>();
  for (const booking of bookings) {
    if (!booking.groomerId) continue;
    const intervals = busy.get(booking.groomerId) ?? [];
    intervals.push({ start: booking.startsAt.getTime(), end: booking.endsAt.getTime() });
    busy.set(booking.groomerId, intervals);
  }
  return busy;
}

function overlapsAny(intervals: BusyInterval[] | undefined, start: number, end: number): boolean {
  return intervals?.some((slot) => slot.start < end && slot.end > start) ?? false;
}

/** `appointments` under another name, for subqueries that look at other rows of the same table. */
const otherAppointments = alias(appointments, "other_appointments");

/**
 * Non-cancelled appointments overlapping [start, end), optionally ignoring one appointment
 * (the one being rescheduled, so it doesn't block its own new time).
 */
function activeAppointmentOverlaps(
  start: Date,
  end: Date,
  excludeAppointmentId?: string,
  table: typeof appointments | typeof otherAppointments = appointments,
) {
  return and(
    lt(table.startsAt, end),
    gt(table.endsAt, start),
    ne(table.status, "cancelled"),
    excludeAppointmentId === undefined ? undefined : ne(table.id, excludeAppointmentId),
  );
}

/**
 * SQL condition that `groomerId` has no non-cancelled appointment overlapping [start, end), other
 * than `excludeAppointmentId`. Put it in the WHERE of the write itself: D1 has no interactive
 * transactions, so a check in an earlier query can be stale by the time the write runs.
 */
export function groomerIsFree(
  groomerId: string,
  start: Date,
  end: Date,
  excludeAppointmentId?: string,
) {
  return notExists(
    getDatabase()
      .select({ id: otherAppointments.id })
      .from(otherAppointments)
      .where(
        and(
          eq(otherAppointments.groomerId, groomerId),
          activeAppointmentOverlaps(start, end, excludeAppointmentId, otherAppointments),
        ),
      ),
  );
}

/**
 * Inserts `appointment` only if its groomer is still free for its time, as one
 * `INSERT … SELECT … WHERE NOT EXISTS` statement, so two concurrent bookings can't both take the
 * same groomer. Returns false when another booking took the groomer first.
 */
export async function insertAppointmentIfGroomerFree(
  appointment: Appointment & { groomerId: string },
): Promise<boolean> {
  const columns = getTableColumns(appointments);
  // Every column, in table order (the INSERT lists them all), encoded like a normal insert would.
  const values = sql.join(
    (Object.keys(columns) as (keyof typeof columns)[]).map((key) =>
      sql.param(appointment[key], columns[key]),
    ),
    sql`, `,
  );

  const inserted = await getDatabase()
    .insert(appointments)
    .select(
      sql`select ${values} where ${groomerIsFree(appointment.groomerId, appointment.startsAt, appointment.endsAt)}`,
    )
    .returning({ id: appointments.id });

  return inserted.length > 0;
}

/** Statuses a customer can still cancel or reschedule. */
export const MODIFIABLE_STATUSES = ["confirmed", "pending"] as const;

export function isModifiableStatus(status: string): boolean {
  return (MODIFIABLE_STATUSES as readonly string[]).includes(status);
}

/** Whether the customer can still cancel or reschedule online: active, and before the cutoff. */
export function canCustomerModify(
  appointment: { status: string; startsAt: Date | string },
  now: Date = new Date(),
): boolean {
  const startsAtMs = new Date(appointment.startsAt).getTime();
  return (
    isModifiableStatus(appointment.status) &&
    startsAtMs - now.getTime() >= CUSTOMER_CHANGE_CUTOFF_HOURS * 60 * 60 * 1000
  );
}

/** Booked in the last few minutes: the confirmation page stresses saving the reference. */
export function isJustBooked(appointment: { createdAt: Date | string }, now: Date = new Date()): boolean {
  return now.getTime() - new Date(appointment.createdAt).getTime() < JUST_BOOKED_MINUTES * 60 * 1000;
}

const JUST_BOOKED_MINUTES = 10;

function normalizePetName(name: string): string {
  return name.normalize("NFC").trim().toLowerCase();
}

export type CustomerChangeAuthorization =
  | { ok: true; appointment: Appointment }
  | { ok: false; status: 403 | 404 | 409; error: string };

/**
 * Looks up the booking by reference and checks the customer may change it: the pet name must
 * match (case and surrounding spaces ignored), and the booking must pass `canCustomerModify`.
 */
export async function authorizeCustomerChange(
  reference: string,
  petName: string,
  now: Date = new Date(),
): Promise<CustomerChangeAuthorization> {
  const [appointment] = await getDatabase()
    .select()
    .from(appointments)
    .where(eq(appointments.bookingReference, reference))
    .limit(1);

  if (!appointment) {
    return { ok: false, status: 404, error: "Booking was not found." };
  }
  if (normalizePetName(appointment.petName) !== normalizePetName(petName)) {
    return { ok: false, status: 403, error: "That pet name doesn't match this booking." };
  }
  if (!isModifiableStatus(appointment.status)) {
    return { ok: false, status: 409, error: `This booking is ${appointment.status} and can no longer be changed.` };
  }
  if (!canCustomerModify(appointment, now)) {
    return {
      ok: false,
      status: 409,
      error: `Online changes close ${CUSTOMER_CHANGE_CUTOFF_HOURS} hours before the visit. Please call us instead.`,
    };
  }
  return { ok: true, appointment };
}

/** The id of the booking with `reference`, or null. */
export async function getAppointmentIdByReference(reference: string): Promise<string | null> {
  const [row] = await getDatabase()
    .select({ id: appointments.id })
    .from(appointments)
    .where(eq(appointments.bookingReference, reference))
    .limit(1);
  return row?.id ?? null;
}

/** Whether `startMs` is one of the slot starts `getAvailableSlots` steps through for a shift. */
function isSlotStart(dateKey: string, shift: { startTime: string }, startMs: number): boolean {
  return (startMs - seoulDate(dateKey, shift.startTime).getTime()) % SLOT_STEP_MS === 0;
}

/** Whether [startMs, endMs) fits inside a shift worked on Seoul date `dateKey`. */
function shiftCovers(
  dateKey: string,
  shift: { startTime: string; endTime: string },
  startMs: number,
  endMs: number,
): boolean {
  return (
    seoulDate(dateKey, shift.startTime).getTime() <= startMs &&
    endMs <= seoulDate(dateKey, shift.endTime).getTime()
  );
}

/** Confirmed or pending visits that haven't started yet. */
export function countUpcomingAppointments(
  appointmentList: AppointmentDetails[],
  now: Date = new Date(),
): number {
  return appointmentList.filter(
    (appointment) =>
      (appointment.status === "confirmed" || appointment.status === "pending") &&
      new Date(appointment.startsAt) > now,
  ).length;
}

type GroomerSearchOptions = {
  /** Ignore this appointment's own time when checking conflicts (rescheduling). */
  excludeAppointmentId?: string;
  /** Pick this groomer when they are free; otherwise fall back to any free groomer. */
  preferredGroomerId?: string | null;
};

export type GroomerSearchResult = {
  groomingPackage: GroomingPackage;
  endsAt: Date;
  /** Null when no groomer serving the neighborhood is scheduled and free for the whole visit. */
  groomerId: string | null;
};

/**
 * Looks up the package and a free groomer for a visit starting at `startsAt`, in one D1 round
 * trip. Returns null when the package doesn't exist.
 */
export async function findAvailableGroomer(
  neighborhood: string,
  packageId: string,
  startsAt: Date,
  { excludeAppointmentId, preferredGroomerId }: GroomerSearchOptions = {},
): Promise<GroomerSearchResult | null> {
  const { dateKey, weekday } = seoulParts(startsAt);
  // The visit's length isn't known until the package is read, so read the rest of the day's
  // bookings; a visit that runs past midnight can't fit a shift anyway.
  const dayEnd = seoulDate(addDays(dateKey, 1), "00:00");

  const [packageRows, schedules, bookings] = await getDatabase().batch([
    packageById(packageId),
    neighborhoodSchedules(neighborhood, weekday),
    neighborhoodGroomerBookings(neighborhood, startsAt, dayEnd, excludeAppointmentId),
  ]);

  const groomingPackage = packageRows[0];
  if (!groomingPackage) return null;

  const startMs = startsAt.getTime();
  const endMs = startMs + groomingPackage.durationMinutes * 60 * 1000;
  const endsAt = new Date(endMs);
  if (endMs > dayEnd.getTime()) return { groomingPackage, endsAt, groomerId: null };

  const busy = busyByGroomer(bookings);
  const freeGroomerIds = schedules
    .filter(
      (schedule) =>
        isSlotStart(dateKey, schedule, startMs) &&
        shiftCovers(dateKey, schedule, startMs, endMs) &&
        !overlapsAny(busy.get(schedule.groomerId), startMs, endMs),
    )
    .map((schedule) => schedule.groomerId);

  const groomerId =
    preferredGroomerId && freeGroomerIds.includes(preferredGroomerId)
      ? preferredGroomerId
      : (freeGroomerIds[0] ?? null);
  return { groomingPackage, endsAt, groomerId };
}

/**
 * Start times (hourly from each shift start, Seoul time) over the next week at which at least one
 * groomer serving `neighborhood` is scheduled and free for the whole package.
 */
export async function getAvailableSlots(
  neighborhood: string,
  packageId: string,
  { excludeAppointmentId }: { excludeAppointmentId?: string } = {},
): Promise<AvailableSlot[]> {
  const now = new Date();
  const { today, end: windowEnd } = bookingWindow(now);

  const [packageRows, schedules, bookings] = await getDatabase().batch([
    packageById(packageId),
    neighborhoodSchedules(neighborhood),
    neighborhoodGroomerBookings(neighborhood, now, windowEnd, excludeAppointmentId),
  ]);

  const groomingPackage = packageRows[0];
  if (!groomingPackage || schedules.length === 0) return [];

  const durationMs = groomingPackage.durationMinutes * 60 * 1000;
  const busy = busyByGroomer(bookings);

  const nowMs = now.getTime();
  const starts = new Set<number>();
  for (let offset = 0; offset < SLOT_WINDOW_DAYS; offset++) {
    const dateKey = addDays(today, offset);
    const weekday = weekdayOf(dateKey);

    for (const schedule of schedules) {
      if (schedule.weekday !== weekday) continue;
      const groomerBusy = busy.get(schedule.groomerId);

      for (
        let start = seoulDate(dateKey, schedule.startTime).getTime();
        shiftCovers(dateKey, schedule, start, start + durationMs);
        start += SLOT_STEP_MS
      ) {
        if (start <= nowMs || starts.has(start)) continue;
        if (overlapsAny(groomerBusy, start, start + durationMs)) continue;
        starts.add(start);
      }
    }
  }

  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => ({ startsAt: new Date(start).toISOString() }));
}
