import type { Appointment } from "@/db/schema";
import {
  MAX_ADDRESS_LENGTH,
  MAX_APARTMENT_LENGTH,
  MAX_PET_BREED_LENGTH,
  MAX_PET_NAME_LENGTH,
} from "@/lib/clipper/constants";
import {
  findAvailableGroomer,
  insertAppointmentIfGroomerFree,
  isWithinBookingWindow,
} from "@/lib/clipper/data";
import { logError, logInfo } from "@/lib/clipper/log";
import { readJsonBody } from "@/lib/clipper/request";

type BookingRequest = {
  petName?: unknown;
  petBreed?: unknown;
  packageId?: unknown;
  neighborhood?: unknown;
  address?: unknown;
  startsAt?: unknown;
  apartment?: unknown;
};

// No 0/O or 1/I, so references read back unambiguously. 32 symbols keep
// `byte % 32` unbiased.
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REFERENCE_LENGTH = 6;
const MAX_REFERENCE_ATTEMPTS = 5;
// Each retry re-runs the groomer search, which then sees the booking that won the race.
const MAX_ASSIGNMENT_ATTEMPTS = 3;

function generateBookingReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(REFERENCE_LENGTH));
  let code = "";
  for (const byte of bytes) code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  return `CLP-${code}`;
}

function isReferenceCollision(error: unknown): boolean {
  // Drizzle wraps the D1 error; the SQLite message may be on either one.
  for (let current = error; current instanceof Error; current = current.cause) {
    if (current.message.includes("UNIQUE constraint failed: appointments.booking_reference")) {
      return true;
    }
  }
  return false;
}

/**
 * Inserts the booking under a fresh reference, drawing a new one on the rare collision.
 * Returns the reference, or null when another booking took the groomer first.
 */
async function insertBooking(
  appointment: Omit<Appointment, "bookingReference"> & { groomerId: string },
): Promise<string | null> {
  for (let attempt = 1; ; attempt++) {
    const bookingReference = generateBookingReference();
    try {
      const inserted = await insertAppointmentIfGroomerFree({ ...appointment, bookingReference });
      return inserted ? bookingReference : null;
    } catch (error) {
      if (attempt >= MAX_REFERENCE_ATTEMPTS || !isReferenceCollision(error)) {
        throw error;
      }
    }
  }
}

function noGroomerAvailable(): Response {
  return Response.json(
    {
      ok: false,
      error: "No groomer is available for that neighborhood and time.",
    },
    { status: 409 },
  );
}

export async function POST(request: Request) {
  try {
    return await createBooking(request);
  } catch (error) {
    logError("Could not create booking", error);
    return Response.json(
      { ok: false, error: "We could not save your booking. Please try again." },
      { status: 500 },
    );
  }
}

async function createBooking(request: Request): Promise<Response> {
  const parsed = await readJsonBody<BookingRequest>(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.body;

  const requiredFields = [
    "petName",
    "petBreed",
    "packageId",
    "neighborhood",
    "address",
    "startsAt",
  ] as const;
  const missingFields = requiredFields.filter((field) => {
    const value = input[field];
    return typeof value !== "string" || value.trim().length === 0;
  });

  if (missingFields.length > 0) {
    return Response.json(
      {
        ok: false,
        error: `Missing required fields: ${missingFields.join(", ")}.`,
      },
      { status: 400 },
    );
  }

  // Trim once so lookups and the stored row see the same values.
  const petName = (input.petName as string).trim();
  const petBreed = (input.petBreed as string).trim();
  const packageId = (input.packageId as string).trim();
  const neighborhood = (input.neighborhood as string).trim();
  const address = (input.address as string).trim();
  const startsAt = new Date((input.startsAt as string).trim());
  const apartment =
    typeof input.apartment === "string"
      ? input.apartment.trim().slice(0, MAX_APARTMENT_LENGTH)
      : "";

  const tooLong = [
    { field: "petName", value: petName, max: MAX_PET_NAME_LENGTH },
    { field: "petBreed", value: petBreed, max: MAX_PET_BREED_LENGTH },
    { field: "address", value: address, max: MAX_ADDRESS_LENGTH },
  ].find(({ value, max }) => value.length > max);
  if (tooLong) {
    return Response.json(
      { ok: false, error: `${tooLong.field} must be at most ${tooLong.max} characters.` },
      { status: 400 },
    );
  }

  if (Number.isNaN(startsAt.getTime())) {
    return Response.json(
      { ok: false, error: "startsAt must be a valid date." },
      { status: 400 },
    );
  }

  // 409 like a taken slot, so the client refreshes its open times.
  if (!isWithinBookingWindow(startsAt)) {
    return Response.json(
      { ok: false, error: "That time is no longer open for booking." },
      { status: 409 },
    );
  }

  const now = new Date();
  const appointmentId = `apt_${crypto.randomUUID()}`;

  for (let attempt = 1; attempt <= MAX_ASSIGNMENT_ATTEMPTS; attempt++) {
    // One D1 round trip for the package and a free groomer, one for the insert.
    const search = await findAvailableGroomer(neighborhood, packageId, startsAt);
    if (!search) {
      return Response.json(
        { ok: false, error: "Grooming package was not found." },
        { status: 404 },
      );
    }
    const { groomingPackage, endsAt, groomerId } = search;
    if (!groomerId) return noGroomerAvailable();

    const bookingReference = await insertBooking({
      id: appointmentId,
      petName,
      petBreed,
      groomerId,
      packageId,
      address,
      neighborhood,
      startsAt,
      endsAt,
      status: "confirmed",
      priceCents: groomingPackage.priceCents,
      // The apartment / floor / gate code is shown to the groomer as a note.
      notes: apartment || null,
      createdAt: now,
      updatedAt: now,
    });

    if (bookingReference) {
      logInfo("Clipper booking created", { bookingReference });
      return Response.json({ ok: true, reference: bookingReference });
    }
  }

  return noGroomerAvailable();
}
