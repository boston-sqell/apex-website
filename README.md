# Apex Logistics — monorepo

Shipment-visibility platform. This repo currently holds the **public scroll-voyage SPA** (Master Build Plan §1.2) ported to a Next.js 15 App Router app, the shared ISO 6346 package, and a **provider-abstracted tracking seam**. The live DCSA event store + carrier-API adapters land in the phases in **§ Tracking backend — roadmap** below.

```
apex website/
├─ apps/
│  └─ web/                 # Next.js 15 (App Router) — the scroll voyage SPA
│     ├─ app/
│     │  ├─ page.tsx       # 5 stations (Home→About→Services→Contact→Tracking), SSR
│     │  ├─ track/[ref]/   # shareable, SSR deep-link view for one shipment
│     │  └─ api/track/[ref]# server-authoritative lookup (validates before lookup)
│     ├─ components/       # "use client" scroll parts (Voyage, VoyageStage, Nav, Tracker…)
│     ├─ lib/
│     │  ├─ tracking.ts          # PUBLIC SEAM — selects provider, exposes async lookup()
│     │  ├─ tracking.types.ts    # view types + DCSA-normalized store types
│     │  ├─ tracking.provider.ts # TrackingProvider interface (the swap boundary)
│     │  └─ tracking.mock.ts     # MockTrackingProvider (demo fixtures; swap for Postgres)
│     └─ public/scenes/    # Higgsfield-generated scene images + hero fly-through video
├─ packages/
│  └─ iso6346/             # shared, unit-tested ISO 6346 validator + ref detection
├─ prototype/              # original static HTML/CSS/JS proof (kept for reference)
├─ pnpm-workspace.yaml · turbo.json
```

## Run

```bash
pnpm install
pnpm dev          # turbo → next dev on http://localhost:3000
pnpm build        # production build
pnpm test         # ISO 6346 unit tests (vitest)
```

## What's wired

- **Scroll voyage (`components/Voyage*`):** Lenis smooth scroll + scroll-driven crossfade between Higgsfield scene images (port → ocean → arrival → delivered), a hero fly-through **video** on station 1, voyage rail, nav active-state, animated stat counters, IntersectionObserver reveals. `prefers-reduced-motion` disables Lenis, skips the video entirely (still image stands in), and shows content instantly. All station content is server-rendered (SSR/crawlable) — the client layer only orchestrates motion.
- **Tracking (`components/Tracker` → `app/api/track/[ref]` → `components/ShipmentResult`):** client auto-detects container/B/L/booking and runs the **ISO 6346 check-digit gate before calling the API**; the API **re-validates server-side before any lookup** and returns generic, non-enumerating errors (200 / 422 invalid-check-digit / 404 unknown). Results show planned/estimated/actual timeline, route map + AIS staleness badge, carrier-vs-previous ETA.
- **Provider seam (`lib/tracking.ts`):** `lookup()` is now **async** and resolves through a `TrackingProvider` interface. The mock is the default implementation; the live Postgres/Terminal49 provider drops in via `TRACKING_PROVIDER` with **no caller changes**. This is the single integration boundary for the whole live-tracking backend.
- **Deep link (`app/track/[ref]`):** the same result, server-rendered for sharing; invalid/unknown refs 404; `robots: noindex`.
- Demo refs: `MSCU1234566` (container), `MAEU765432190` (B/L).

## Styling — Tailwind v4 + shadcn/ui

Tailwind v4 (`@tailwindcss/postcss`) and shadcn/ui (new-york) are layered in alongside the hand-written voyage CSS. shadcn design tokens in `app/globals.css` are mapped to the navy brand, and `<html class="dark">` selects the dark palette. UI primitives live in `components/ui/` (`button`, `input`, `textarea`, `select` (Radix), `card`, `badge`) and are used by the tracker, contact form, service cards, hero CTAs, and result panel. `components.json` is configured so `npx shadcn@latest add <component>` works for more.

> Note: after switching between `next build` and `next dev` in one session the dev server can serve a **stale `.next/cache`** (Tailwind appears missing). Fix: `rm -rf apps/web/.next` then `pnpm dev`. A clean checkout is unaffected.

## The scroll world — scrubbed camera flight

The Higgsfield fly-through videos are **scrubbed by scroll, never autoplayed**: `Voyage` polls scroll position in a rAF loop and computes progress through each scene group (station 0 → port flight, 1+2 → ocean crossing, 3+4 → arrival); `VoyageStage` lerps the active video's `currentTime` toward that progress, so the camera flies exactly as fast as you scroll. Stations are tall scroll runways (190–240vh) whose content is `position:sticky` — text holds centered while the world moves, then releases into the next station. Because all motion is user-scroll-driven, the videos stay mounted under `prefers-reduced-motion` (autoplay/smooth-scroll/reveals still collapse).

Videos are encoded with dense keyframes (`-g 6`, ~1.4–1.6 MB each) — required for smooth `currentTime` seeking; don't re-encode with default keyframe intervals or scrubbing will stutter.

## Scene assets (Higgsfield)

Generated with the Higgsfield CLI (`seedream_v4_5` images, `seedance1_5` image-to-video), art direction: isometric cinematic diorama, deep-navy / cyan-glow / amber palette. In `apps/web/public/scenes/`:
- images: `scene-port/ocean/arrival.webp` (84–191 KB) — first-paint fallback under each video
- videos: `hero/ocean/arrival-flythrough.mp4` (~1.4–1.6 MB, scrub-encoded) + matching `*-poster.webp`

## Brand tokens (placeholders)

Two places, both in `app/globals.css`: the shadcn tokens (`--primary`, `--accent`, …) and the voyage tokens (`--brand-navy`, `--brand-cyan`, `--brand-teal`, `--brand-amber`). Copy, services, offices, stats live in `app/page.tsx` pending the client's real assets.

## Tracking backend — architecture & roadmap

**Locked decisions** (see `Apex-Container-BL-Tracking-Implementation-Plan.md` for full rationale):

| Decision | Choice |
|---|---|
| Runtime | **Lean serverless on Next.js** + managed Postgres (Neon/Supabase). Domain logic kept framework-free so a later lift to NestJS is a move, not a rewrite. |
| Provider (Phase 1) | **Terminal49 primary** (webhook-native, normalizes 30+ carriers, free dev key for 10 containers); adapter interface built to accept a **ShipsGo waterfall fallback** in Phase 3. |
| Schema | **DCSA Track & Trace 3.0** event model (5 phases; PLN/EST/ACT classifier), normalized relationally: `shipments · equipment · transport_calls · tracking_events`. |
| Updates | **Inbound webhooks**, never polling. `provider_event_id` UNIQUE → idempotent writes. |
| Vessel S-AIS | **Deferred** to a later phase (AISstream free coastal → Spire/Kpler paid). |

**Roadmap:**

- **Phase 0 — Foundations.** Provision managed Postgres; add Drizzle schema + first migration; Terminal49 dev key into env. *(DB provisioning is a manual step you own.)*
- **Phase 1 — Read path on real storage.** Implement `PostgresTrackingProvider.lookup()` behind the existing `TrackingProvider` seam; seed the two demo refs as DB rows; flip `TRACKING_PROVIDER=postgres`. **No component/API/caller edits — the seam is already in place (done ✅).**
- **Phase 2 — Registration + webhooks.** `register()` creates a Terminal49 tracking request; `POST /api/webhooks/terminal49` verifies the signature, maps payloads → `tracking_events` (idempotent), fans B/L → `equipment`.
- **Phase 3 — Resilience & waterfall.** Add `ShipsGoTrackingProvider` behind the same interface; `resolveProvider(ref)` routing; a bounded daily reconciliation job (stale shipments only) to catch missed webhooks; alerting seam on delay/ETA-revision events.
- **Phase 4 (later).** Vessel S-AIS position feeding the map; auth + customer dashboard; admin; full alerts engine.

## Not yet built (upcoming phases)

Postgres DCSA event store + Drizzle schema (Phase 0), `PostgresTrackingProvider` (Phase 1), Terminal49 registration + webhook receiver (Phase 2), ShipsGo fallback + reconciliation (Phase 3), AIS worker + auth + dashboard (Phase 4). **`lib/tracking.ts` is the seam where the mock is replaced by the live provider — already abstracted, so the swap is a one-line provider selection.**
```
