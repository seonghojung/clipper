import { getAppointmentIdByReference, getAvailableSlots } from "@/lib/clipper/data";
import { logError } from "@/lib/clipper/log";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const neighborhood = searchParams.get("neighborhood")?.trim();
  const packageId = searchParams.get("packageId")?.trim();
  // When rescheduling, the booking's own time shouldn't hide slots from itself.
  const reference = searchParams.get("reference")?.trim();

  if (!neighborhood || !packageId) {
    return Response.json(
      { ok: false, error: "neighborhood and packageId are required." },
      { status: 400 },
    );
  }

  try {
    const excludeAppointmentId = reference
      ? ((await getAppointmentIdByReference(reference)) ?? undefined)
      : undefined;
    return Response.json({
      slots: await getAvailableSlots(neighborhood, packageId, { excludeAppointmentId }),
    });
  } catch (error) {
    logError("Could not load booking slots", error, { neighborhood, packageId });

    return Response.json(
      { ok: false, error: "We could not load available times." },
      { status: 500 },
    );
  }
}
