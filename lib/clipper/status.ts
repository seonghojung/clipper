/** How each appointment status reads and looks, shared by every screen that shows one. */

export type StatusTone = "success" | "info" | "warn" | "danger";

type StatusMeta = { label: string; tone: StatusTone };

const STATUS_META: Record<string, StatusMeta> = {
  confirmed: { label: "Confirmed", tone: "success" },
  pending: { label: "Pending", tone: "warn" },
  completed: { label: "Completed", tone: "info" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export function statusMeta(status: string): StatusMeta {
  return STATUS_META[status] ?? { label: status ? status[0].toUpperCase() + status.slice(1) : "Booked", tone: "info" };
}

/** Pill badge: border, background and text. */
export const STATUS_BADGE_CLASS: Record<StatusTone, string> = {
  success: "border-success-line bg-success-soft text-success-ink",
  info: "border-info-line bg-brand-soft text-info-ink",
  warn: "border-warn-line bg-warn-soft text-warn-ink",
  danger: "border-danger-line bg-danger-soft text-danger-ink",
};

/** Status as plain coloured text. */
export const STATUS_TEXT_CLASS: Record<StatusTone, string> = {
  success: "text-success-ink",
  info: "text-info-ink",
  warn: "text-warn-ink",
  danger: "text-danger-ink",
};

/** Headline and the sentence under it on the appointment page. */
export function statusHeadline(status: string, petName: string, visitDay: string): { title: string; body: string } {
  switch (status) {
    case "cancelled":
      return { title: `${petName}'s visit is cancelled.`, body: `Your visit on ${visitDay} won't go ahead. We hope to see you again soon.` };
    case "completed":
      return { title: `${petName}'s visit is complete.`, body: `Thanks for having us on ${visitDay}. We hope ${petName} is enjoying the fresh groom.` };
    case "pending":
      return { title: `${petName}'s visit is almost set.`, body: `We're confirming a groomer for ${visitDay} and will update this page once it's set.` };
    default:
      return { title: `${petName} is on the books.`, body: `We'll see you on ${visitDay}. Your groomer will bring the good towels—and a little extra patience.` };
  }
}
