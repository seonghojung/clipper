/** Shared by the booking form and `POST /api/bookings`; safe to import on the client. */
export const MAX_APARTMENT_LENGTH = 200;

/** id of the booking form section on the home page. */
export const BOOKING_SECTION_ID = "book";
/** Link to the booking form from any page. */
export const BOOKING_HREF = `/#${BOOKING_SECTION_ID}`;

/** Customers can cancel or reschedule online until this many hours before the visit starts. */
export const CUSTOMER_CHANGE_CUTOFF_HOURS = 24;
