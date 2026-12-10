# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Clipper is a booking app for an at-home dog grooming service in Seoul. Customers pick a package, neighborhood and time; `POST /api/bookings` auto-assigns a free groomer (`findAvailableGroomer` in `lib/clipper/data.ts`) and returns a `CLP-XXXXXX` booking reference used to look up the appointment.

## Stack

- **Framework**: `vinext` (React Server Components on Vite), **not** stock Next.js. `next.config.ts`, `next-env.d.ts` and the `app/` router are vinext's Next-compatible conventions, not leftover scaffolding — don't reach for Next.js-only CLI commands or features.
- **Runtime**: Cloudflare Workers via `@cloudflare/vite-plugin` + `wrangler`. Bindings come from `cloudflare:workers` `env` (`DB` = D1, `IMAGES` = Cloudflare Images; see `wrangler.jsonc`).
- **DB**: Cloudflare D1 (SQLite) via Drizzle ORM. Schema `db/schema.ts`, SQL migrations in `drizzle/`. Timestamps are `timestamp_ms` integers; money is integer `priceCents`.
- **UI**: Tailwind v4 (no tailwind config file), shadcn/ui new-york style in `components/ui/`, imported via `@/components/ui`. App components live in `components/clipper/`.
- npm (pinned 10.9.2). Import alias `@/*` → repo root.

## Commands

- `npm run dev` — vinext dev server (localhost:3000)
- `npm run build` — `vinext build` to `dist/`; `start`/`deploy` read the generated `dist/server/wrangler.json`
- `npm run lint` — ESLint flat config; prefix intentionally unused vars with `_`
- `npx tsc --noEmit` — type-check (no script for it; don't assume `build` type-checks)
- `npm run cf-typegen` — regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc` bindings (don't hand-edit that file)
- `npm run db:migrate:local` then `npm run db:seed:local` — required before first `npm run dev`. Local D1 state lives in `.wrangler/`; no Cloudflare account needed.

**`db:seed:local` deletes all rows in every table before re-seeding** — it's a reset, not an additive seed.

## Verification

No tests or CI. Verify with `npm run lint`, `npx tsc --noEmit`, `npm run build`, and for booking-flow/UI changes, exercise it in `npm run dev`.

## Conventions

- Get a Drizzle client with `getDatabase()` from `lib/clipper/db.ts`; don't construct new ones in route handlers.
- Schema changes need a new migration in `drizzle/` (don't edit `0000_initial.sql`).
- Business times are **Seoul local time (UTC+9)**. The current availability logic uses `getUTCDay`/`getUTCHours` and the client sends zone-less `${date}T${time}` — this is a known bug, not intended behavior. Don't copy the UTC pattern into new code.
- Speak Korean only

## Deploy & git

- Local only for now: `database_id` in `wrangler.jsonc` is `"local"`. Don't run `npm run deploy` or any `wrangler d1 ... --remote` command.
- Push branches and open PRs against `origin` (seonghojung/clipper). `upstream` (nomadcoders/clipper) is for pulling updates only — never push or open PRs there.
