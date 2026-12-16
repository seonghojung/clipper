import { getAppointmentIdByReference, getAvailableSlots } from "@/lib/clipper/data";
import { jsonError, withErrorResponse } from "@/lib/clipper/request";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const neighborhood = searchParams.get("neighborhood")?.trim();
  const packageId = searchParams.get("packageId")?.trim();
  // When rescheduling, the booking's own time shouldn't hide slots from itself.
  const reference = searchParams.get("reference")?.trim();

  if (!neighborhood || !packageId) {
    return jsonError(400, "neighborhood and packageId are required.");
  }

  return withErrorResponse(
    async () => {
      const excludeAppointmentId = reference
        ? ((await getAppointmentIdByReference(reference)) ?? undefined)
        : undefined;
      return Response.json({
        slots: await getAvailableSlots(neighborhood, packageId, { excludeAppointmentId }),
      });
    },
    {
      log: "Could not load booking slots",
      userError: "We could not load available times.",
      fields: { neighborhood, packageId },
    },
  );
}
