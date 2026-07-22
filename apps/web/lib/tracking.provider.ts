/**
 * The `TrackingProvider` seam.
 *
 * This is the single boundary the whole live-tracking backend plugs into.
 * The mock implements it today; the Postgres-backed provider will implement it
 * once the DCSA event store lands, and a second (fallback) provider can be
 * added behind the same interface for the Phase-3 waterfall — all without
 * touching a single caller (`/api/track/[ref]`, `/track/[ref]`).
 *
 * `lookup` is async by design: the mock resolves instantly, but the real
 * provider will `await` a database query. Making it async NOW means swapping
 * the implementation later requires no changes to any caller.
 */

import type { Shipment } from "./tracking.types";

export interface RegisterResult {
  ok: boolean;
  /** Provider's handle for the registered shipment, stored for webhook correlation. */
  providerShipmentId?: string;
  error?: string;
}

/** Optional hints for registration. When omitted, the type is auto-detected. */
export interface RegisterOptions {
  /** 4-char carrier SCAC (e.g. "MAEU"). Omit to let the provider auto-detect. */
  scac?: string;
  /** Explicit reference type override. Omit to auto-detect from the reference. */
  type?: "container" | "bl" | "booking";
}

export interface TrackingProvider {
  /** Human-readable provider name (e.g. "mock", "terminal49", "shipsgo"). */
  readonly name: string;

  /** Look up a normalized shipment by reference. Resolves null when unknown. */
  lookup(ref: string): Promise<Shipment | null>;

  /**
   * Optional: ask the upstream provider to begin tracking a reference (creates
   * a tracking request / subscription so events start flowing to our webhook).
   * The mock has no upstream, so it omits this.
   */
  register?(ref: string, opts?: RegisterOptions): Promise<RegisterResult>;
}
