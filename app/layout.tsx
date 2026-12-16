import type { Metadata } from "next";
import { themeInitScript } from "@/components/clipper/theme-toggle";

import "./globals.css";

export const metadata: Metadata = {
  // Pages set their own title; the template adds the brand ("Appointments · Clipper").
  title: { default: "Clipper — At-home grooming in Seoul", template: "%s · Clipper" },
  description: "Book a thoughtful, at-home grooming visit for your favorite pet.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The init script sets the "dark" class before hydration, so the attribute differs from the server render.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-sand text-sand-ink antialiased">
        {children}
      </body>
    </html>
  );
}
