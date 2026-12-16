import { eq } from "drizzle-orm";

import {
  appointments,
  groomingPackages,
} from "@/db/schema";
import { MAX_APARTMENT_LENGTH } from "@/lib/clipper/constants";
import { findAvailableGroomer, isWithinBookingWindow } from "@/lib/clipper/data";
import { getDatabase } from "@/lib/clipper/db";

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

export async function POST(request: Request) {
  let input: BookingRequest;

  try {
    input = (await request.json()) as BookingRequest;
  } catch {
    return Response.json(
      { ok: false, error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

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

  const db = getDatabase();
  const [groomingPackage] = await db
    .select()
    .from(groomingPackages)
    .where(eq(groomingPackages.id, packageId))
    .limit(1);

  if (!groomingPackage) {
    return Response.json(
      { ok: false, error: "Grooming package was not found." },
      { status: 404 },
    );
  }

  const endsAt = new Date(
    startsAt.getTime() + groomingPackage.durationMinutes * 60 * 1000,
  );
  const groomerId = await findAvailableGroomer(
    neighborhood,
    startsAt,
    endsAt,
  );

  if (!groomerId) {
    return Response.json(
      {
        ok: false,
        error: "No groomer is available for that neighborhood and time.",
      },
      { status: 409 },
    );
  }

  const now = new Date();
  const appointmentId = `apt_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  // A reference collision is rare but possible; draw a new one and retry.
  let bookingReference: string;
  for (let attempt = 1; ; attempt++) {
    bookingReference = generateBookingReference();
    try {
      await db.insert(appointments).values({
        id: appointmentId,
        bookingReference,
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
      break;
    } catch (error) {
      if (attempt >= MAX_REFERENCE_ATTEMPTS || !isReferenceCollision(error)) {
        throw error;
      }
    }
  }

  console.info("Clipper booking created", { bookingReference });

  return Response.json({ ok: true, reference: bookingReference });
}
