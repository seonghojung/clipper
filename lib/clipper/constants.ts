/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/**
 * What customers are told about payment, on the booking form and the appointment page. It states
 * what the app does today: a groomer is assigned on booking and nothing is charged online.
 * Update it here once a payment policy exists.
 */
export const PAYMENT_NOTE = "No payment is taken online.";

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
