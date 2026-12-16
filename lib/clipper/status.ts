import { Check, Clock3, type LucideIcon, X } from "lucide-react";

import type { AppointmentStatus } from "@/db/schema";

/** How each appointment status reads and looks, shared by every screen that shows one. */
export const STATUS_META: Record<
  AppointmentStatus,
  {
    label: string;
    /** Badge variant for the status pill. */
    tone: "success" | "info" | "warn" | "danger";
    /** The status as plain coloured text. */
    textClass: string;
    icon: LucideIcon;
  }
> = {
  confirmed: { label: "Confirmed", tone: "success", textClass: "text-success-ink", icon: Check },
  pending: { label: "Pending", tone: "warn", textClass: "text-warn-ink", icon: Clock3 },
  completed: { label: "Completed", tone: "info", textClass: "text-info-ink", icon: Check },
  cancelled: { label: "Cancelled", tone: "danger", textClass: "text-danger-ink", icon: X },
};
