/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** Longest pet name, breed and street address `POST /api/bookings` accepts; the form uses the same limits. */
export const MAX_PET_NAME_LENGTH = 50;
export const MAX_PET_BREED_LENGTH = 50;
export const MAX_ADDRESS_LENGTH = 200;

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
