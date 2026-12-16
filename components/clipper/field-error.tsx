import { cn } from "@/lib/utils";

/** A field's validation message. Point the control's `aria-describedby` at `id` while `message` is set. */
export function FieldError({ id, message, className }: { id: string; message?: string; className?: string }) {
  return message ? <p id={id} className={cn("mt-1.5 text-xs font-semibold text-danger-ink", className)}>{message}</p> : null;
}
