import { getBookingOptions } from "@/lib/clipper/data";
import { logError } from "@/lib/clipper/log";

export async function GET() {
  try {
    return Response.json(await getBookingOptions());
  } catch (error) {
    logError("Could not load booking options", error);

    return Response.json(
      { ok: false, error: "We could not load booking options." },
      { status: 500 },
    );
  }
}
