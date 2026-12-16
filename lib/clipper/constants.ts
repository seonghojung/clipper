/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** Clipper's phone line, for anything customers can't do online. */
export const PHONE_DISPLAY = "02-555-0142";
export const PHONE_HREF = "tel:+8225550142";

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
