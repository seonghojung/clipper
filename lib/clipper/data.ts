import {
  and,
  desc,
  eq,
  gt,
  inArray,
  lt,
  ne,
} from "drizzle-orm";

import {
  appointments,
  groomerSchedules,
  groomerServiceAreas,
  groomers,
  groomingPackages,
} from "@/db/schema";

import type { Appointment } from "@/db/schema";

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

  const [packageRows, neighborhoodRows] = await Promise.all([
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

/**
 * Non-cancelled appointments overlapping [start, end), optionally ignoring one appointment
 * (the one being rescheduled, so it doesn't block its own new time).
 */
function activeAppointmentOverlaps(start: Date, end: Date, excludeAppointmentId?: string) {
  return and(
    lt(appointments.startsAt, end),
    gt(appointments.endsAt, start),
    ne(appointments.status, "cancelled"),
    excludeAppointmentId === undefined ? undefined : ne(appointments.id, excludeAppointmentId),
  );
}

/** Statuses a customer can still cancel or reschedule. */
export const MODIFIABLE_STATUSES = ["confirmed", "pending"] as const;

/** Whether the customer can still cancel or reschedule online: active, and before the cutoff. */
export function canCustomerModify(
  appointment: { status: string; startsAt: Date | string },
  now: Date = new Date(),
): boolean {
  const startsAtMs = new Date(appointment.startsAt).getTime();
  return (
    (MODIFIABLE_STATUSES as readonly string[]).includes(appointment.status) &&
    startsAtMs - now.getTime() >= CUSTOMER_CHANGE_CUTOFF_HOURS * 60 * 60 * 1000
  );
}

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
  if (!(MODIFIABLE_STATUSES as readonly string[]).includes(appointment.status)) {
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

export async function findAvailableGroomer(
  neighborhood: string,
  startsAt: Date,
  endsAt: Date,
  { excludeAppointmentId, preferredGroomerId }: GroomerSearchOptions = {},
): Promise<string | null> {
  const { dateKey, weekday } = seoulParts(startsAt);
  const schedules = await neighborhoodSchedules(neighborhood, weekday);

  const candidates = schedules.filter(
    (schedule) =>
      isSlotStart(dateKey, schedule, startsAt.getTime()) &&
      shiftCovers(dateKey, schedule, startsAt.getTime(), endsAt.getTime()),
  );
  if (candidates.length === 0) return null;

  const candidateIds = candidates.map((schedule) => schedule.groomerId);
  const conflictingAppointments = await getDatabase()
    .select({ groomerId: appointments.groomerId })
    .from(appointments)
    .where(
      and(
        inArray(appointments.groomerId, candidateIds),
        activeAppointmentOverlaps(startsAt, endsAt, excludeAppointmentId),
      ),
    );

  const busyGroomerIds = new Set(
    conflictingAppointments
      .map((appointment) => appointment.groomerId)
      .filter((groomerId): groomerId is string => Boolean(groomerId)),
  );

  const freeGroomerIds = candidates
    .map((schedule) => schedule.groomerId)
    .filter((groomerId) => !busyGroomerIds.has(groomerId));

  if (preferredGroomerId && freeGroomerIds.includes(preferredGroomerId)) {
    return preferredGroomerId;
  }
  return freeGroomerIds[0] ?? null;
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
  const db = getDatabase();
  const now = new Date();
  const { today, end: windowEnd } = bookingWindow(now);

  const [packageRows, schedules, bookings] = await Promise.all([
    db
      .select({ durationMinutes: groomingPackages.durationMinutes })
      .from(groomingPackages)
      .where(eq(groomingPackages.id, packageId))
      .limit(1),
    neighborhoodSchedules(neighborhood),
    // Every booking (in any neighborhood) of groomers who serve this one.
    db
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
          activeAppointmentOverlaps(now, windowEnd, excludeAppointmentId),
        ),
      ),
  ]);

  const groomingPackage = packageRows[0];
  if (!groomingPackage || schedules.length === 0) return [];

  const durationMs = groomingPackage.durationMinutes * 60 * 1000;
  const busyByGroomer = new Map<string, { start: number; end: number }[]>();
  for (const booking of bookings) {
    if (!booking.groomerId) continue;
    const busy = busyByGroomer.get(booking.groomerId) ?? [];
    busy.push({ start: booking.startsAt.getTime(), end: booking.endsAt.getTime() });
    busyByGroomer.set(booking.groomerId, busy);
  }

  const nowMs = now.getTime();
  const starts = new Set<number>();
  for (let offset = 0; offset < SLOT_WINDOW_DAYS; offset++) {
    const dateKey = addDays(today, offset);
    const weekday = weekdayOf(dateKey);

    for (const schedule of schedules) {
      if (schedule.weekday !== weekday) continue;
      const busy = busyByGroomer.get(schedule.groomerId) ?? [];

      for (
        let start = seoulDate(dateKey, schedule.startTime).getTime();
        shiftCovers(dateKey, schedule, start, start + durationMs);
        start += SLOT_STEP_MS
      ) {
        if (start <= nowMs || starts.has(start)) continue;
        const end = start + durationMs;
        if (busy.some((slot) => slot.start < end && slot.end > start)) continue;
        starts.add(start);
      }
    }
  }

  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => ({ startsAt: new Date(start).toISOString() }));
}
