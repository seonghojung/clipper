import { and, eq, inArray } from "drizzle-orm";

import { appointments } from "@/db/schema";
import { MODIFIABLE_STATUSES, authorizeCustomerChange } from "@/lib/clipper/data";
import { getDatabase } from "@/lib/clipper/db";
import { logInfo } from "@/lib/clipper/log";
import { jsonError, optionalString, readJsonBody, withErrorResponse } from "@/lib/clipper/request";

type RouteContext = { params: Promise<{ reference: string }> };

/** Cancel a booking. Cancellation is final; the freed slot reopens immediately. */
export async function POST(request: Request, { params }: RouteContext) {
  const { reference } = await params;
  return withErrorResponse(() => cancelBooking(request, reference), {
    log: "Could not cancel booking",
    userError: "We could not cancel your booking. Please try again.",
    fields: { bookingReference: reference },
  });
}

async function cancelBooking(request: Request, reference: string): Promise<Response> {
  const parsed = await readJsonBody<{ petName?: unknown }>(request);
  if (!parsed.ok) return parsed.response;

  const petName = optionalString(parsed.body.petName);
  if (!petName) return jsonError(400, "Missing required fields: petName.");

  const authorization = await authorizeCustomerChange(reference, petName);
  if (!authorization.ok) return jsonError(authorization.status, authorization.error);

  const updated = await getDatabase()
    .update(appointments)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(
      and(
        eq(appointments.id, authorization.appointment.id),
        inArray(appointments.status, [...MODIFIABLE_STATUSES]),
      ),
    )
    .returning({ id: appointments.id });

  if (updated.length === 0) return jsonError(409, "This booking can no longer be changed.");

  logInfo("Clipper booking cancelled", { bookingReference: reference });

  return Response.json({ ok: true, reference });
}
