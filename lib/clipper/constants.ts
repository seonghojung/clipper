/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** Breeds offered in the booking form, A–Z. Anything else goes through its "Other" option as free text. */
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

/** Longest breed name the booking form takes as free text. */
export const MAX_OTHER_BREED_LENGTH = 50;

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
