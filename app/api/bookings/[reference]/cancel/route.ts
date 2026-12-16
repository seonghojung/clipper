import { and, eq, inArray } from "drizzle-orm";

import { appointments } from "@/db/schema";
import { MODIFIABLE_STATUSES, authorizeCustomerChange } from "@/lib/clipper/data";
import { getDatabase } from "@/lib/clipper/db";

type RouteContext = { params: Promise<{ reference: string }> };

/** Cancel a booking. Cancellation is final; the freed slot reopens immediately. */
export async function POST(request: Request, { params }: RouteContext) {
  const { reference } = await params;

  let input: { petName?: unknown };
  try {
    input = (await request.json()) as { petName?: unknown };
  } catch {
    return Response.json({ ok: false, error: "Request body must be valid JSON." }, { status: 400 });
  }

  const petName = typeof input.petName === "string" ? input.petName.trim() : "";
  if (!petName) {
    return Response.json({ ok: false, error: "Missing required fields: petName." }, { status: 400 });
  }

  const authorization = await authorizeCustomerChange(reference, petName);
  if (!authorization.ok) {
    return Response.json({ ok: false, error: authorization.error }, { status: authorization.status });
  }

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

  if (updated.length === 0) {
    return Response.json({ ok: false, error: "This booking can no longer be changed." }, { status: 409 });
  }

  console.info("Clipper booking cancelled", { bookingReference: reference });

  return Response.json({ ok: true, reference });
}
