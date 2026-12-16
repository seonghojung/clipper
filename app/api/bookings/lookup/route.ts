import { findBookingReference } from "@/lib/clipper/data";
import { logError } from "@/lib/clipper/log";
import { readJsonBody } from "@/lib/clipper/request";

/** One answer for an unknown reference and a wrong pet name: this form doesn't say which was wrong. */
function notFound(): Response {
  return Response.json(
    { ok: false, error: "We couldn’t find a booking with that reference and pet name." },
    { status: 404 },
  );
}

/** Find a booking by reference + pet name; the customer-facing replacement for a public list. */
export async function POST(request: Request) {
  try {
    const parsed = await readJsonBody<{ reference?: unknown; petName?: unknown }>(request);
    if (!parsed.ok) return parsed.response;
    const { reference, petName } = parsed.body;

    if (typeof reference !== "string" || !reference.trim() || typeof petName !== "string" || !petName.trim()) {
      return Response.json({ ok: false, error: "Enter your booking reference and pet name." }, { status: 400 });
    }

    const found = await findBookingReference(reference, petName);
    return found ? Response.json({ ok: true, reference: found }) : notFound();
  } catch (error) {
    logError("Could not look up booking", error);
    return Response.json({ ok: false, error: "We couldn’t look up that booking. Please try again." }, { status: 500 });
  }
}
