/**
 * Longest values `POST /api/bookings` accepts, shared with the form inputs' `maxLength`; safe to import on the client.
 * Breed is server-only: the form picks it from a fixed list.
 */
export const MAX_PET_NAME_LENGTH = 50;
export const MAX_PET_BREED_LENGTH = 50;
export const MAX_ADDRESS_LENGTH = 200;
export const MAX_APARTMENT_LENGTH = 200;

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
