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

import { getDatabase } from "./db";
import { addDays, seoulDate, seoulParts } from "./time";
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

export async function findAvailableGroomer(
  neighborhood: string,
  startsAt: Date,
  endsAt: Date,
): Promise<string | null> {
  const db = getDatabase();
  const { weekday, time: requestedStart } = seoulParts(startsAt);
  const requestedEnd = seoulParts(endsAt).time;

  const scheduledGroomers = await db
    .select({
      groomerId: groomers.id,
      startTime: groomerSchedules.startTime,
      endTime: groomerSchedules.endTime,
    })
    .from(groomers)
    .innerJoin(
      groomerServiceAreas,
      eq(groomerServiceAreas.groomerId, groomers.id),
    )
    .innerJoin(
      groomerSchedules,
      and(
        eq(groomerSchedules.groomerId, groomers.id),
        eq(groomerSchedules.weekday, weekday),
      ),
    )
    .where(
      and(
        eq(groomers.active, true),
        eq(groomerServiceAreas.neighborhood, neighborhood),
        eq(groomerSchedules.available, true),
      ),
    );

  const candidates = scheduledGroomers.filter(
    (groomer) =>
      groomer.startTime <= requestedStart && groomer.endTime >= requestedEnd,
  );
  if (candidates.length === 0) return null;

  const candidateIds = candidates.map((groomer) => groomer.groomerId);
  const conflictingAppointments = await db
    .select({ groomerId: appointments.groomerId })
    .from(appointments)
    .where(
      and(
        inArray(appointments.groomerId, candidateIds),
        lt(appointments.startsAt, endsAt),
        gt(appointments.endsAt, startsAt),
        ne(appointments.status, "cancelled"),
      ),
    );

  const busyGroomerIds = new Set(
    conflictingAppointments
      .map((appointment) => appointment.groomerId)
      .filter((groomerId): groomerId is string => Boolean(groomerId)),
  );

  return (
    candidates.find((groomer) => !busyGroomerIds.has(groomer.groomerId))
      ?.groomerId ?? null
  );
}

/**
 * Start times (on the hour, Seoul time) over the next week at which at least one
 * groomer serving `neighborhood` is scheduled and free for the whole package.
 */
export async function getAvailableSlots(
  neighborhood: string,
  packageId: string,
  now: Date = new Date(),
): Promise<AvailableSlot[]> {
  const db = getDatabase();
  const today = seoulParts(now).dateKey;
  const windowEnd = seoulDate(addDays(today, SLOT_WINDOW_DAYS), "00:00");

  const [packageRows, schedules, bookings] = await Promise.all([
    db
      .select({ durationMinutes: groomingPackages.durationMinutes })
      .from(groomingPackages)
      .where(eq(groomingPackages.id, packageId))
      .limit(1),
    db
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
        ),
      ),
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
          lt(appointments.startsAt, windowEnd),
          gt(appointments.endsAt, now),
          ne(appointments.status, "cancelled"),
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
    const { weekday } = seoulParts(seoulDate(dateKey, "12:00"));

    for (const schedule of schedules) {
      if (schedule.weekday !== weekday) continue;
      const shiftEnd = seoulDate(dateKey, schedule.endTime).getTime();
      const busy = busyByGroomer.get(schedule.groomerId) ?? [];

      for (
        let start = seoulDate(dateKey, schedule.startTime).getTime();
        start + durationMs <= shiftEnd;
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
