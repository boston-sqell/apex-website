/**
 * Tracking seam — the public entry point (`@/lib/tracking`).
 *
 * Selects the active `TrackingProvider` and exposes the same `lookup()` the
 * app already imports. Flip the provider with the `TRACKING_PROVIDER` env var:
 *   (unset) | "mock"  → demo fixtures (default; always works, no DB)
 *   "postgres"         → live Supabase DCSA event store
 *
 * Only server code imports this at runtime (the API route + the deep-link
 * page); client components import the *types* only (erased at build), so the
 * Postgres/Drizzle deps never reach the browser bundle.
 *
 * NOTE: `lookup()` is async (returns a Promise). Callers must `await`.
 */

import type { Shipment } from "./tracking.types";
import type { TrackingProvider, RegisterResult, RegisterOptions } from "./tracking.provider";
import { MockTrackingProvider } from "./tracking.mock";
import { PostgresTrackingProvider } from "./tracking.postgres";

// Re-export view types so existing `import { Shipment } from "@/lib/tracking"` keeps working.
export type { Shipment, TrackingEvent, EventStatus } from "./tracking.types";
export type { TrackingProvider, RegisterResult } from "./tracking.provider";

function createProvider(): TrackingProvider {
  const which = process.env.TRACKING_PROVIDER?.toLowerCase() ?? "mock";
  switch (which) {
    case "postgres":
      return new PostgresTrackingProvider();
    case "mock":
    default:
      return new MockTrackingProvider();
  }
}

// Single shared instance per server runtime.
let _provider: TrackingProvider | null = null;
export function getProvider(): TrackingProvider {
  return (_provider ??= createProvider());
}

/** Look up a normalized shipment by reference. Resolves null when unknown. */
export function lookup(ref: string): Promise<Shipment | null> {
  return getProvider().lookup(ref);
}

/**
 * Begin live tracking for a reference (creates an upstream tracking request).
 * Side-effectful and may consume a provider credit — call only on explicit
 * user intent, never on a bare read. Unsupported on the mock provider.
 */
export function register(ref: string, opts?: RegisterOptions): Promise<RegisterResult> {
  const p = getProvider();
  if (!p.register) {
    return Promise.resolve({
      ok: false,
      error: "Live registration is not available on the current provider.",
    });
  }
  return p.register(ref, opts);
}
