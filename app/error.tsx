"use client";

import { RefreshCcw } from "lucide-react";

import { PhoneLink } from "@/components/clipper/phone-link";
import { StatusPage, statusActionClassName } from "@/components/clipper/status-page";

export default function RootError({ reset }: { reset: () => void }) {
  return (
    <StatusPage
      eyebrow="Something went wrong"
      title="We couldn’t load this page."
      action={<button type="button" onClick={reset} className={statusActionClassName}><RefreshCcw aria-hidden="true" className="size-4" /> Try again</button>}
    >
      Please try again in a moment. To book right away, call us at <PhoneLink />.
    </StatusPage>
  );
}
