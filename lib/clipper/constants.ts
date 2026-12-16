/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** Payment line under the total on the booking form and appointment page; replace once there is a payment policy. */
export const PAYMENT_NOTE = "No payment is taken online.";

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
