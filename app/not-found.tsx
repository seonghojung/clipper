import Link from "next/link";

import { StatusPage, statusActionClassName } from "@/components/clipper/status-page";

export default function NotFound() {
  return (
    <StatusPage
      eyebrow="Page not found"
      title="We can’t find that page."
      action={<Link href="/#book-prism" className={statusActionClassName}>Book a visit</Link>}
    >
      The link may be old or mistyped. You can start a new booking from the home page.
    </StatusPage>
  );
}
