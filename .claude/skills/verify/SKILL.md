---
name: verify
description: How to run and drive Clipper's booking flow to verify a change at runtime.
---

# Verify Clipper

## Launch
- First time: `npm run db:migrate:local && npm run db:seed:local` (seed **wipes all rows**).
- `npm run dev` → http://localhost:3000. Check: `curl -s -o /dev/null -w "%{http_code}" localhost:3000`.

## Drive (browser)
- `/` → "Find a time" scrolls to `#book-prism`. Form is prefilled (Luna, Miniature Poodle, Full Groom, Itaewon), so pick a slot and click "Confirm visit →".
- Success redirects to `/appointments/CLP-XXXXXX`. `/appointments` is a lookup form: booking reference + pet name → that booking's page (`POST /api/bookings/lookup`; wrong name or unknown reference → 404).
- After booking, reload `/#book-prism`: slots overlapping the booked one for that groomer should disappear.

## Drive (API)
- Slots: `GET /api/booking-slots?neighborhood=Itaewon&packageId=pkg_full_groom` → `{slots:[{startsAt}]}` (UTC ISO).
- Book: `POST /api/bookings` JSON `{petName, petBreed, packageId, neighborhood, address, startsAt, apartment?}`.
- Expected errors: taken or off-grid time → 409 "No groomer…"; past or beyond 7-day window → 409 "no longer open"; missing fields / bad JSON / bad date → 400; unknown package → 404.

## Gotchas
- A hydration-mismatch console error on `<html>`/`<body>` comes from browser extensions (`data-immersive-translate-*`, `cz-shortcut-listen`), not from the app.
- Bookings you make persist in `.wrangler/` local D1; re-seed to reset.
