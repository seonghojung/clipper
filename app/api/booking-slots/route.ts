import { getAvailableSlots } from "@/lib/clipper/data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const neighborhood = searchParams.get("neighborhood")?.trim();
  const packageId = searchParams.get("packageId")?.trim();

  if (!neighborhood || !packageId) {
    return Response.json(
      { ok: false, error: "neighborhood and packageId are required." },
      { status: 400 },
    );
  }

  try {
    return Response.json({ slots: await getAvailableSlots(neighborhood, packageId) });
  } catch (error) {
    console.error("Could not load booking slots", error);

    return Response.json(
      { ok: false, error: "We could not load available times." },
      { status: 500 },
    );
  }
}
