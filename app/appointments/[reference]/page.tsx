import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AppointmentCard } from "@/components/clipper/appointment-card";
import { BookingConfirmation } from "@/components/clipper/booking-confirmation";
import { ManageBooking } from "@/components/clipper/manage-booking";
import { SiteFooter, SiteHeader } from "@/components/clipper/site-header";
import { canCustomerModify, getAppointmentByReference, getBookingOptions } from "@/lib/clipper/data";

type AppointmentPageProps = {
  params: Promise<{ reference: string }>;
};

export const dynamic = "force-dynamic";

export default async function AppointmentPage({ params }: AppointmentPageProps) {
  const { reference } = await params;
  const [appointment, { packages }] = await Promise.all([
    getAppointmentByReference(reference),
    getBookingOptions(),
  ]);

  if (!appointment) {
    notFound();
  }

  const manageState =
    appointment.status === "cancelled"
      ? "cancelled"
      : canCustomerModify(appointment)
        ? "editable"
        : "closed";

  return (
    <main className="relative min-h-screen overflow-hidden bg-canvas text-ink">
      <div aria-hidden="true" className="absolute -right-[28rem] -top-[35rem] h-[62rem] w-[62rem] rotate-[24deg] bg-[linear-gradient(135deg,#ffdb80,#ff8f70_28%,#d783ff_52%,#7a73ff_74%,#68d5ff)] opacity-55 blur-[3px] dark:opacity-25" />
      <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 lg:px-12">
        <SiteHeader />

        <div className="relative mx-auto max-w-4xl pt-8 sm:pt-14">
          <Link href="/appointments" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-ink-muted transition-colors hover:text-brand-ink">
            <ArrowLeft aria-hidden="true" className="size-4" /> All appointments
          </Link>
          <BookingConfirmation appointment={appointment} />

          <div className="mt-7">
            <AppointmentCard appointment={appointment} />
          </div>

          <ManageBooking
            reference={appointment.reference}
            neighborhood={appointment.neighborhood}
            packageId={appointment.packageId}
            startsAt={appointment.startsAt}
            priceCents={appointment.priceCents}
            packages={packages}
            state={manageState}
          />
        </div>

        <SiteFooter className="mt-16 max-w-4xl" />
      </div>
    </main>
  );
}
