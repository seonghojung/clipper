import { and, eq, inArray } from "drizzle-orm";

import { appointments, groomingPackages } from "@/db/schema";
import {
  MODIFIABLE_STATUSES,
  authorizeCustomerChange,
  findAvailableGroomer,
  isWithinBookingWindow,
} from "@/lib/clipper/data";
import { getDatabase } from "@/lib/clipper/db";

type RouteContext = { params: Promise<{ reference: string }> };

type RescheduleRequest = {
  petName?: unknown;
  startsAt?: unknown;
  packageId?: unknown;
};

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** Reschedule a booking (new time and/or package), keeping its reference. */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { reference } = await params;

  let input: RescheduleRequest;
  try {
    input = (await request.json()) as RescheduleRequest;
  } catch {
    return Response.json({ ok: false, error: "Request body must be valid JSON." }, { status: 400 });
  }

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
  const [groomingPackage] = await db
    .select()
    .from(groomingPackages)
    .where(eq(groomingPackages.id, packageId))
    .limit(1);

  if (!groomingPackage) {
    return Response.json({ ok: false, error: "Grooming package was not found." }, { status: 404 });
  }

  const endsAt = new Date(startsAt.getTime() + groomingPackage.durationMinutes * 60 * 1000);
  const groomerId = await findAvailableGroomer(appointment.neighborhood, startsAt, endsAt, {
    excludeAppointmentId: appointment.id,
    preferredGroomerId: appointment.groomerId,
  });

  if (!groomerId) {
    return Response.json(
      { ok: false, error: "No groomer is available for that neighborhood and time." },
      { status: 409 },
    );
  }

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
    // Guard against a cancel landing between the checks above and this write.
    .where(and(eq(appointments.id, appointment.id), inArray(appointments.status, [...MODIFIABLE_STATUSES])))
    .returning({ id: appointments.id });

  if (updated.length === 0) {
    return Response.json({ ok: false, error: "This booking can no longer be changed." }, { status: 409 });
  }

  console.info("Clipper booking rescheduled", { bookingReference: reference });

  return Response.json({ ok: true, reference });
}
