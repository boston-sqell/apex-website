# Apex Scroll World: Implementation Record and Roadmap

Last updated: 2026-07-18

## Purpose

This document records the verified scroll-world problems, the fixes implemented in the July 2026 pass, and the recommended next phases. It is intended to prevent future animation work from reintroducing timing, accessibility, or performance problems.

## Experience baseline

The experience contains five content stations and three cinematic media scenes:

1. Home — port/crane
2. About — ocean crossing
3. Services — ocean crossing
4. Contact — destination arrival
5. Tracking — destination arrival

The implementation uses Next.js, React, Lenis, native sticky sections, scroll-scrubbed MP4 video, and IntersectionObserver reveals. The scene media is decorative; semantic content and forms remain HTML.

## Scroll World re-audit correction

Status: P0 media-production gap confirmed on 2026-07-18.

The current experience is a synchronized, scroll-scrubbed multi-scene website. It is not yet a true seamless Scroll World camera chain. The three clips were rendered independently and are blended with crossfades; a crossfade can soften a cut but cannot create frame continuity.

Verified boundary-frame similarity:

- port clip final frame to ocean clip first frame: SSIM 0.368888;
- ocean clip final frame to arrival clip first frame: SSIM 0.375127;
- a frame-identical production handoff should be effectively 1.0 before the small insurance crossfade.

The required flagship media phase is Scroll World Architecture A: sequential forward legs, with every next leg generated from the actual final frame of the preceding rendered leg. This logistics experience should not use pull-back connectors that reverse camera velocity at chapter seams.

Until that media chain is rendered, documentation and release notes must describe the current transitions as synchronized crossfades, not as a continuous no-cut camera flight.

## Work completed

### 1. Unified scroll timeline

Status: Complete

Previously, active navigation used a viewport-midpoint rule while video progress used section tops and bottoms. That caused videos to finish early and scene changes to occur before their content chapters.

The new timeline:

- uses the same midpoint boundaries for chapter state and scene transitions;
- maps the port camera from Home to the About boundary;
- maps the ocean camera from About to the Contact boundary;
- maps the arrival camera from Contact to Tracking;
- uses scroll-scrubbed smoothstep crossfades instead of elapsed-time opacity transitions.

Primary file: `apps/web/components/Voyage.tsx`

### 2. Dynamic layout synchronization

Status: Complete

A `ResizeObserver` now re-measures stations when content height changes. This prevents a tracking result, responsive wrapping, or font/layout change from leaving scene progress stale.

Primary file: `apps/web/components/Voyage.tsx`

### 3. True reduced-motion path

Status: Complete

Motion policy updated on 2026-07-19: fine-pointer desktop environments always receive
the full cinematic Scroll World, even when the browser reports
`prefers-reduced-motion: reduce`. Touch/coarse-pointer environments continue to honor
the preference and receive:

- native scrolling instead of Lenis;
- static scene artwork with no mounted video;
- no scene scale transforms or crossfade animation;
- immediately visible content;
- normal-height sections instead of extended scroll runways.

Primary files:

- `apps/web/components/Voyage.tsx`
- `apps/web/components/VoyageStage.tsx`
- `apps/web/app/globals.css`

The runtime `motion-full` / `motion-reduced` class is now the single policy source.
CSS no longer independently disables video from the media query, preventing a desktop
browser profile from mounting a valid video and then hiding it.

### 4. Media and animation scheduling

Status: Complete

The stage no longer runs a permanent video-seeking animation loop. It schedules frames only while a visible video is settling toward its scroll target.

Only the active and next useful video are mounted. Later video and background assets are not painted at the initial scene. This reduces early decode, memory, and network pressure.

Primary file: `apps/web/components/VoyageStage.tsx`

### 5. Reliable chapter reveals

Status: Complete

Reveal observation moved from sticky child elements to station containers. Each chapter now reveals only when its station enters, with a short capped stagger. Reduced motion bypasses the reveal animation.

Primary files:

- `apps/web/components/Voyage.tsx`
- `apps/web/app/globals.css`

### 6. Mobile navigation and journey context

Status: Complete

Mobile now has:

- a 44×44 menu control;
- an Escape-dismissable navigation panel;
- current-page semantics;
- all five chapter links;
- a compact fixed chapter indicator;
- the quote action inside the mobile menu on narrow phones.

Primary files:

- `apps/web/components/Nav.tsx`
- `apps/web/components/VoyageRail.tsx`
- `apps/web/app/globals.css`

### 7. Keyboard and screen-reader improvements

Status: Complete

Implemented:

- skip-to-content link;
- global visible focus treatment;
- `aria-current` for primary navigation and journey progress;
- keyboard-triggered destination focus;
- accessible, clickable desktop progress nodes;
- focusable section headings without adding them to normal tab order.

### 8. Service icon consistency

Status: Complete

Placeholder Unicode glyphs were replaced with a consistent Lucide outline icon set. This avoids font-dependent rendering and clarifies the service categories.

Primary file: `apps/web/app/page.tsx`

### 9. Scroll scrub engine hardening

Status: Complete for the existing three-clip experience.

Implemented after the Scroll World re-audit:

- clips are fetched into Blob object URLs, removing dependence on HTTP byte-range support;
- object URLs are revoked when clips leave the active/adjacent media window;
- no more than two video elements are mounted at once;
- seeks are coalesced and `currentTime` is never changed while `video.seeking` is true;
- mobile uses a coarser seek threshold to reduce decoder pressure;
- the latest scroll target wins after an in-flight seek completes;
- the matching scene poster stays visible until a real seeked frame paints;
- loaded mobile videos are primed with muted play-to-pause after the first user gesture;
- seek work is suspended while the document is hidden;
- a failed clip fetch leaves the static scene visible instead of exposing a blank stage.

Primary file: `apps/web/components/VoyageStage.tsx`

### 10. Mobile viewport and safe-area hardening

Status: Complete for the current desktop-media fallback.

Implemented:

- height-only resize events from a coarse-pointer mobile browser are ignored;
- orientation changes still rebuild the scroll measurements;
- fixed navigation, skip link, mobile progress, mobile menu, and footer clear device safe areas;
- viewport metadata now enables `viewport-fit=cover`.

Primary files:

- `apps/web/components/Voyage.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/layout.tsx`

### 11. Event-driven scroll scheduling

Status: Complete.

The application-level permanent requestAnimationFrame loop was removed. Native scroll and Lenis events now schedule one coalesced measurement frame. Lenis animation frames are requested only while smoothing or programmatic navigation is active.

Primary file: `apps/web/components/Voyage.tsx`

## Deliberate decisions

- Native sticky positioning remains. It is robust and does not trap scrolling.
- Scroll snapping remains disabled. Forms and long mobile content should not be forced between snap points.
- The existing three video scenes remain as an interim asset set. They are verified as non-frame-matched and must not be presented as a finished seamless chain.
- Native 9:16 mobile clips were not generated silently. The Scroll World production phase requires an explicit mobile-credit decision first.
- Contact remains before Tracking for now to avoid changing approved information architecture without product evidence.
- Audio remains absent. Any future sound must be opt-in and muted by default.
- GSAP remains installed but is not required by the current scroll engine. Remove it if no later motion system uses it.

## Suggested next changes

### Priority P0 - Frame-locked media production

#### Render the continuous logistics camera chain

Problem: the current independently rendered clips have non-matching boundary frames, so no frontend transition can make them a genuine no-cut flight.

Suggested solution: use Architecture A and render five to seven sequential forward legs. Feed each leg's actual extracted final frame into the next leg as its start image. Keep the final second of every leg in a slow forward drift and begin the next leg with the same motion contract.

Expected impact: the central Scroll World illusion becomes physically credible in forward and reverse scroll.

Difficulty: Large. Requires Higgsfield generation, review, re-roll allowance, encoding, and seam QA.

#### Decide whether to render a native mobile chain

Problem: the current 16:9 clips are center-cropped by `object-fit: cover` on portrait phones.

Suggested solution: before media generation, choose desktop only or desktop plus a separately composed native 9:16 chain. Native mobile roughly doubles the video-generation credit spend. A cropped landscape encode is only an explicitly approved stopgap.

Expected impact: important subjects and camera direction remain legible on phones.

Difficulty: Large when included with the production chain.

### Priority P1 — Narrative and conversion

#### Move Tracking before Contact

Problem: the sales form interrupts the story before the strongest product proof.

Suggested solution: make Tracking the functional climax, then end with the destination/contact handoff.

Expected impact: stronger persuasion and a more emotionally resolved ending.

Difficulty: Medium.

#### Turn Services into shipment route legs

Problem: six equal cards feel like a catalogue and repeat one motion pattern.

Suggested solution: represent pickup, port, main carriage, customs, warehousing, and delivery as sequential route nodes. Activate one node and its details at a time.

Expected impact: more memorable service comprehension and less visual repetition.

Difficulty: Medium.

### Priority P1 — Visual depth

#### Add layered 2.5D scene planes

Problem: each scene is currently a single video/image plane.

Suggested solution: add lightweight foreground silhouettes, wake/route overlays, clouds or haze, and interface annotations moving at different amplitudes.

Expected impact: stronger spatial depth without WebGL cost.

Difficulty: Medium.

#### Add narrative transition masks

Problem: scenes still depend mainly on crossfades.

Suggested solution: use container edges, crane cables, water reflections, or route lines as CSS/SVG masks between chapters.

Expected impact: authored cinematic transitions and a clearer journey metaphor.

Difficulty: Medium to Large.

### Priority P2 — Flagship experience

#### Hybrid WebGL logistics diorama

Problem: video cannot respond meaningfully to pointer movement, route selection, or live data.

Suggested solution: replace only the fixed visual stage with an optimized Three.js/React Three Fiber diorama. Keep navigation, content, forms, and tracking results as semantic HTML. Preserve poster/video fallback for low-power and reduced-motion modes.

Expected impact: genuine signature interactivity and controllable camera choreography.

Difficulty: Large.

#### Transform the vessel wake into tracking data

Problem: the cinematic stage and tracking product still feel like adjacent systems.

Suggested solution: animate the ocean wake into a route line, then into milestone and ETA components as Tracking enters.

Expected impact: connects spectacle directly to the product value proposition.

Difficulty: Large.

### Priority P3 — Optional atmosphere

#### User-initiated spatial audio

Problem: the world has no ambient presence.

Suggested solution: add an explicit sound toggle with harbor, ocean, and arrival layers. Default to off, store preference, pause when hidden, and provide independent volume control.

Expected impact: deeper atmosphere for visitors who opt in.

Difficulty: Large.

## Performance budgets for future work

- Initial media: target ≤2.5 MiB.
- Initial JavaScript: target ≤160 kB.
- Mid-range mobile: target ≥50 fps during active scroll.
- No permanent animation frame loops while idle.
- No more than two resident video decoders.
- No WebGL requirement for content, navigation, forms, or tracking.
- Pause all decorative work when the document is hidden.
- Test with 4× CPU slowdown and slow 4G before release.

## Required QA matrix

- 320, 390, 768, 1024, and 1440 px widths
- iOS Safari and Android Chrome
- keyboard-only navigation
- screen-reader landmark and current-state checks
- `prefers-reduced-motion: reduce` on touch/coarse-pointer devices
- `prefers-reduced-motion: reduce` on fine-pointer desktop (must remain full motion)
- browser back/forward with hash destinations
- rapid forward and reverse scrolling
- direct links to every station
- tracking result expansion
- failed media loading
- low-power/save-data fallback when implemented

## Files changed in this pass

- `apps/web/app/globals.css`
- `apps/web/app/page.tsx`
- `apps/web/components/Nav.tsx`
- `apps/web/components/Voyage.tsx`
- `apps/web/components/VoyageRail.tsx`
- `apps/web/components/VoyageStage.tsx`
- `apps/web/lib/voyage.ts`
- `SCROLL_WORLD_CHANGELOG.md`

## Verification record

- Scroll World boundary-frame audit: Failed continuity by design of the current assets (SSIM 0.368888 and 0.375127); P0 media regeneration recorded.
- Existing clip encoding audit: Passed for scrub readiness (H.264, yuv420p, 24 fps, GOP 6, no audio, faststart).
- TypeScript typecheck: Passed.
- Production build: Passed (Next.js optimized build, 153 kB first-load JS for / after engine hardening).
- Desktop visual and semantic test: Passed at 1440×900.
- Mobile visual/navigation test: Passed at 390×844 with zero horizontal overflow.
- Desktop full-motion policy: Passed in the in-app browser while it reported `prefers-reduced-motion: reduce`. The fine-pointer environment selected `motion-full`, mounted two Blob-backed videos, exposed a 4.042 s seekable range, and advanced the active clip from 0 to 0.52 s during the About scroll. Coarse-pointer reduced-motion regression remains part of the required mobile QA matrix.
- Full-motion runtime engine: Passed in headless Chrome at desktop and coarse-pointer mobile emulation. Two Blob-backed videos were resident, the active clip painted and scrubbed, seekable duration was 4.042 s, horizontal body overflow was zero, and no application runtime errors were reported.
- Full-motion physical-device choreography: iOS Safari and Android Chrome QA remains required.
