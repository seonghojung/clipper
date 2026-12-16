/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** Suggestions for the booking form's breed field (A–Z, then Mixed Breed); customers can type any other breed. */
export const DOG_BREEDS = [
  "Beagle",
  "Bichon Frise",
  "Border Collie",
  "Chihuahua",
  "Cocker Spaniel",
  "Dachshund",
  "French Bulldog",
  "German Shepherd",
  "Golden Retriever",
  "Jindo",
  "Labrador Retriever",
  "Maltese",
  "Miniature Poodle",
  "Miniature Schnauzer",
  "Pomeranian",
  "Poodle",
  "Shiba Inu",
  "Shih Tzu",
  "Spitz",
  "Toy Poodle",
  "Welsh Corgi",
  "Yorkshire Terrier",
  "Mixed Breed",
] as const;

/** Longest breed the booking form takes. */
export const MAX_PET_BREED_LENGTH = 50;

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
