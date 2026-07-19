# Apex Logistics — Scroll Voyage SPA (front-end)

The public five-station scroll experience from the Master Build Plan §1.2 — **Home → About → Services → Contact → Tracking** — built as a single-page "container voyage." This is the weeks 5–6 front-end deliverable; the tracking console runs on **mock demo data** until the NestJS/DCSA event store is wired.

## Run

```bash
# any static server; e.g.
python -m http.server 8123
# then open http://localhost:8123
```

No build step. GSAP + ScrollTrigger + Lenis load from CDN (`index.html`); vendor them into `/js` before production to hold the < 1.5 MB payload budget offline.

## Files

| File | Role |
|---|---|
| `index.html` | All five stations, server-crawlable static markup, inline SVG scenes |
| `css/styles.css` | **Brand tokens as CSS variables at `:root`** — swap on brand handover (one file) |
| `js/tracking.js` | ISO 6346 check-digit validator, input auto-detection, mock shipment store (`window.ApexTracking`) |
| `js/main.js` | Lenis smooth scroll, ScrollTrigger scene crossfades + parallax + counters, forms, tracker UI |

## What's wired

- **Scroll voyage:** 5 crossfading SVG scenes (port crane → departure → ocean → arrival → delivered) driven by scroll progress, shared sky-gradient shift, right-side voyage rail, nav active-state. `prefers-reduced-motion` collapses all motion; content never depends on animation. `<noscript>` shows full static content.
- **Tracking console:** auto-detects container (ISO 6346) / B/L / booking; **check-digit validation runs before any lookup** (mirrors the "validate before any paid API call" rule); generic non-enumerating error messages; in-place expanding result with ACT/EST/PLN timeline, route map + AIS staleness badge, carrier ETA vs. previous ETA.
  - Demo refs: `MSCU1234566` (container), `MAEU765432190` (B/L).
- **Contact form:** client-side validation + honeypot spam trap; no transmission (front-end demo).

## Brand tokens (placeholders — replace on handover)

Edit `:root` in `css/styles.css`: `--brand-navy`, `--brand-cyan`, `--brand-teal`, `--brand-amber` (CTA). Copy, service list, offices, and stats in `index.html` are placeholders pending the client's real assets.

## Port to Next.js (App Router)

Each station becomes a section in `app/page.tsx` (server-rendered for SEO). The scroll orchestration (`main.js`) and tracker (`tracking.js`) become client components (`"use client"`). Swap `window.ApexTracking.lookup` for a call to the NestJS tracking API; move ISO 6346 validation into the shared workspace package so client + server share one validator. The `/track/[ref]` deep-link route replaces the in-place "full view" link.
