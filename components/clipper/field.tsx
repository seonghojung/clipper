import { useId, type ReactNode } from "react";

/**
 * A visible label tied to its control by id: the one labelling pattern for Clipper forms.
 * `children` receives the id to put on the control. A native label, so no Radix ships to the client.
 */
export function Field({ label, className, children }: { label: ReactNode; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={className ? `grid gap-2 ${className}` : "grid gap-2"}>
      <label htmlFor={id} className="text-xs font-bold text-ink-muted">{label}</label>
      {children(id)}
    </div>
  );
}
