/**
 * Tracking domain types.
 *
 * Two layers live here:
 *  1. The **view types** (`Shipment`, `TrackingEvent`) that the UI already
 *     consumes (`ShipmentResult.tsx`, the API route, the deep-link page).
 *     These are unchanged from the original mock so no component edits are
 *     required.
 *  2. The **DCSA-normalized store types** (`NormalizedEvent`, …) that the live
 *     Postgres-backed provider will assemble a `Shipment` from. They mirror the
 *     DCSA Track & Trace 3.0 event model (classifier PLN/EST/ACT, the three
 *     event categories, phase). They are forward-looking: nothing consumes them
 *     yet, but the mapper + schema in the DB phase will.
 */

/* ─────────────────────────  View types (UI contract)  ───────────────────── */

/** DCSA event classifier: Planned / Estimated / Actual. */
export type EventStatus = "ACT" | "EST" | "PLN";

export interface TrackingEvent {
  status: EventStatus;
  when: string;
  what: string;
  where: string;
}

export interface Shipment {
  ref: string;
  kind: string;
  carrier: string;
  status: string;
  delayed: boolean;
  updatedMin: number;
  staleMin: number;
  origin: string;
  dest: string;
  transship: string;
  eta: string;
  etaWas: string;
  vessel: string;
  events: TrackingEvent[];
}

/* ──────────────────  DCSA-normalized store types (future)  ─────────────────
 * The live provider will read these from Postgres and fold them into the
 * `Shipment` view type above. Shapes track DCSA Track & Trace 3.0.
 * ------------------------------------------------------------------------- */

/** DCSA event categories. */
export type DcsaEventType = "SHIPMENT" | "TRANSPORT" | "EQUIPMENT";

/** DCSA shipment phases. */
export type DcsaPhase =
  | "PRE_SHIPMENT"
  | "PRE_OCEAN"
  | "OCEAN"
  | "POST_OCEAN"
  | "POST_SHIPMENT";

/** One normalized, idempotent event row (mirrors the `tracking_events` table). */
export interface NormalizedEvent {
  providerEventId: string; // UNIQUE — makes webhook writes idempotent
  eventType: DcsaEventType;
  classifier: EventStatus; // === DCSA PLN | EST | ACT
  eventCode: string;
  description: string;
  locationUnlocode?: string;
  eventDateTime: string; // ISO-8601
  equipmentNumber?: string; // container number, when EQUIPMENT
  vesselName?: string;
  voyage?: string;
}
