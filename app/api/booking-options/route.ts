import { getBookingOptions } from "@/lib/clipper/data";
import { withErrorResponse } from "@/lib/clipper/request";

export function GET() {
  return withErrorResponse(async () => Response.json(await getBookingOptions()), {
    log: "Could not load booking options",
    userError: "We could not load booking options.",
  });
}
