# Apex Logistics — monorepo

Shipment-visibility platform. This repo currently holds the **public scroll-voyage SPA** (Master Build Plan §1.2) ported to a Next.js 15 App Router app, plus the shared ISO 6346 package. The NestJS API / DCSA event store / provider adapters land in later phases.

```
apex website/
├─ apps/
│  └─ web/                 # Next.js 15 (App Router) — the scroll voyage SPA
│     ├─ app/
│     │  ├─ page.tsx       # 5 stations (Home→About→Services→Contact→Tracking), SSR
│     │  ├─ track/[ref]/   # shareable, SSR deep-link view for one shipment
│     │  └─ api/track/[ref]# server-authoritative lookup (validates before lookup)
│     ├─ components/       # "use client" scroll parts (Voyage, VoyageStage, Nav, Tracker…)
│     ├─ lib/tracking.ts   # mock provider (swap for NestJS API)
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

## Not yet done (next phases)

NestJS API + DCSA event store, real `TrackingProvider` adapters (Terminal49 / ShipsGo), AISstream worker, auth + customer dashboard, alerts engine, admin. `lib/tracking.ts` is the seam where the mock is replaced by the live API.
```
