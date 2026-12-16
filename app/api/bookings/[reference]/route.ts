import { and, eq, inArray } from "drizzle-orm";

import { appointments } from "@/db/schema";
import {
  MODIFIABLE_STATUSES,
  authorizeCustomerChange,
  findAvailableGroomer,
  groomerIsFree,
  isModifiableStatus,
  isWithinBookingWindow,
} from "@/lib/clipper/data";
import { getDatabase } from "@/lib/clipper/db";
import { logError, logInfo } from "@/lib/clipper/log";
import { readJsonBody } from "@/lib/clipper/request";

type RouteContext = { params: Promise<{ reference: string }> };

type RescheduleRequest = {
  petName?: unknown;
  startsAt?: unknown;
  packageId?: unknown;
};

// Each retry re-runs the groomer search, which then sees the booking that won the race.
const MAX_ASSIGNMENT_ATTEMPTS = 3;

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function noGroomerAvailable(): Response {
  return Response.json(
    { ok: false, error: "No groomer is available for that neighborhood and time." },
    { status: 409 },
  );
}

/** Reschedule a booking (new time and/or package), keeping its reference. */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { reference } = await params;

  try {
    return await rescheduleBooking(request, reference);
  } catch (error) {
    logError("Could not reschedule booking", error, { bookingReference: reference });
    return Response.json(
      { ok: false, error: "We could not change your booking. Please try again." },
      { status: 500 },
    );
  }
}

async function rescheduleBooking(request: Request, reference: string): Promise<Response> {
  const parsed = await readJsonBody<RescheduleRequest>(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.body;

  const petName = optionalString(input.petName);
  const startsAtInput = optionalString(input.startsAt);
  const packageIdInput = optionalString(input.packageId);

  if (!petName) {
    return Response.json({ ok: false, error: "Missing required fields: petName." }, { status: 400 });
  }
  if (!startsAtInput && !packageIdInput) {
    return Response.json({ ok: false, error: "Provide a new startsAt or packageId." }, { status: 400 });
  }

  const newStartsAt = startsAtInput ? new Date(startsAtInput) : undefined;
  if (newStartsAt && Number.isNaN(newStartsAt.getTime())) {
    return Response.json({ ok: false, error: "startsAt must be a valid date." }, { status: 400 });
  }

  const authorization = await authorizeCustomerChange(reference, petName);
  if (!authorization.ok) {
    return Response.json({ ok: false, error: authorization.error }, { status: authorization.status });
  }
  const { appointment } = authorization;

  const startsAt = newStartsAt ?? appointment.startsAt;
  const packageId = packageIdInput ?? appointment.packageId;
  const timeChanged = startsAt.getTime() !== appointment.startsAt.getTime();
  const packageChanged = packageId !== appointment.packageId;

  if (!timeChanged && !packageChanged) {
    return Response.json(
      { ok: false, error: "That's already your booking's time and service." },
      { status: 400 },
    );
  }

  // 409 like a taken slot, so the client refreshes its open times.
  if (timeChanged && !isWithinBookingWindow(startsAt)) {
    return Response.json({ ok: false, error: "That time is no longer open for booking." }, { status: 409 });
  }

  const db = getDatabase();

  for (let attempt = 1; attempt <= MAX_ASSIGNMENT_ATTEMPTS; attempt++) {
    // One D1 round trip for the package and a free groomer, one for the update.
    const search = await findAvailableGroomer(appointment.neighborhood, packageId, startsAt, {
      excludeAppointmentId: appointment.id,
      preferredGroomerId: appointment.groomerId,
    });
    if (!search) {
      return Response.json({ ok: false, error: "Grooming package was not found." }, { status: 404 });
    }
    const { groomingPackage, endsAt, groomerId } = search;
    if (!groomerId) return noGroomerAvailable();

    const updated = await db
      .update(appointments)
      .set({
        startsAt,
        endsAt,
        packageId,
        groomerId,
        // Same service keeps the price it was booked at; a new service takes its current price.
        priceCents: packageChanged ? groomingPackage.priceCents : appointment.priceCents,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(appointments.id, appointment.id),
          // Guard against a cancel landing between the checks above and this write…
          inArray(appointments.status, [...MODIFIABLE_STATUSES]),
          // …and against another booking taking the groomer in the meantime.
          groomerIsFree(groomerId, startsAt, endsAt, appointment.id),
        ),
      )
      .returning({ id: appointments.id });

    if (updated.length > 0) {
      logInfo("Clipper booking rescheduled", { bookingReference: reference });
      return Response.json({ ok: true, reference });
    }

    // Nothing was written: either the booking was cancelled, or the groomer was just taken.
    const [current] = await db
      .select({ status: appointments.status })
      .from(appointments)
      .where(eq(appointments.id, appointment.id))
      .limit(1);
    if (!current || !isModifiableStatus(current.status)) {
      return Response.json({ ok: false, error: "This booking can no longer be changed." }, { status: 409 });
    }
  }

  return noGroomerAvailable();
}
