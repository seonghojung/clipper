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
import { logInfo } from "@/lib/clipper/log";
import { jsonError, optionalString, readJsonBody, withErrorResponse } from "@/lib/clipper/request";

type RouteContext = { params: Promise<{ reference: string }> };

type RescheduleRequest = {
  petName?: unknown;
  startsAt?: unknown;
  packageId?: unknown;
};

// Each retry re-runs the groomer search, which then sees the booking that won the race.
const MAX_ASSIGNMENT_ATTEMPTS = 3;

function noGroomerAvailable(): Response {
  return jsonError(409, "No groomer is available for that neighborhood and time.");
}

/** Reschedule a booking (new time and/or package), keeping its reference. */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { reference } = await params;
  return withErrorResponse(() => rescheduleBooking(request, reference), {
    log: "Could not reschedule booking",
    userError: "We could not change your booking. Please try again.",
    fields: { bookingReference: reference },
  });
}

async function rescheduleBooking(request: Request, reference: string): Promise<Response> {
  const parsed = await readJsonBody<RescheduleRequest>(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.body;

  const petName = optionalString(input.petName);
  const startsAtInput = optionalString(input.startsAt);
  const packageIdInput = optionalString(input.packageId);

  if (!petName) return jsonError(400, "Missing required fields: petName.");
  if (!startsAtInput && !packageIdInput) return jsonError(400, "Provide a new startsAt or packageId.");

  const newStartsAt = startsAtInput ? new Date(startsAtInput) : undefined;
  if (newStartsAt && Number.isNaN(newStartsAt.getTime())) {
    return jsonError(400, "startsAt must be a valid date.");
  }

  const authorization = await authorizeCustomerChange(reference, petName);
  if (!authorization.ok) return jsonError(authorization.status, authorization.error);
  const { appointment } = authorization;

  const startsAt = newStartsAt ?? appointment.startsAt;
  const packageId = packageIdInput ?? appointment.packageId;
  const timeChanged = startsAt.getTime() !== appointment.startsAt.getTime();
  const packageChanged = packageId !== appointment.packageId;

  if (!timeChanged && !packageChanged) {
    return jsonError(400, "That's already your booking's time and service.");
  }

  // 409 like a taken slot, so the client refreshes its open times.
  if (timeChanged && !isWithinBookingWindow(startsAt)) {
    return jsonError(409, "That time is no longer open for booking.");
  }

  const db = getDatabase();

  for (let attempt = 1; attempt <= MAX_ASSIGNMENT_ATTEMPTS; attempt++) {
    // One D1 round trip for the package and a free groomer, one for the update.
    const search = await findAvailableGroomer(appointment.neighborhood, packageId, startsAt, {
      excludeAppointmentId: appointment.id,
      preferredGroomerId: appointment.groomerId,
    });
    if (!search) return jsonError(404, "Grooming package was not found.");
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
      return jsonError(409, "This booking can no longer be changed.");
    }
  }

  return noGroomerAvailable();
}
