import { PHONE_DISPLAY, PHONE_HREF } from "@/lib/clipper/constants";

/** Clipper's phone number as an inline call link, for anything customers can't do online. */
export function PhoneLink() {
  return <a href={PHONE_HREF} className="font-bold text-brand-ink hover:text-ink">{PHONE_DISPLAY}</a>;
}
