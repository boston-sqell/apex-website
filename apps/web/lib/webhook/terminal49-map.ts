/**
 * Terminal49 webhook → DCSA normalizer (PURE — no DB, no I/O).
 *
 * Terminal49 delivers a JSON:API envelope: `data` is a webhook notification
 * (`data.attributes.event` = the event name, `data.id` = idempotency key) and
 * `included[]` carries the referenced objects (shipment, container,
 * transport_event, tracking_request). Field names inside those objects are not
 * fully enumerated in public docs, so this reads them defensively and always
 * degrades gracefully: unknown shapes still yield the raw event for the log.
 *
 * Returns an intermediate the route applies to Postgres. Kept pure so it can be
 * unit-tested against captured real payloads once we have them.
 */

import type { EventStatus, DcsaEventType, NormalizedEvent } from "../tracking.types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

export interface NormalizedWebhook {
  eventName: string;
  reference: string | null;
  referenceType: "container" | "bl" | "booking" | null;
  scac: string | null;
  shipmentPatch: {
    status?: string;
    carrierEta?: Date;
    vesselName?: string;
    voyage?: string;
    originUnlocode?: string;
    destUnlocode?: string;
    kind?: string;
  };
  containers: { number: string; isoSizeType?: string }[];
  events: NormalizedEvent[];
}

/** Human labels for common Terminal49 transport-event names. Fallback prettifies. */
const EVENT_LABELS: Record<string, string> = {
  vessel_loaded: "Loaded on vessel",
  vessel_departed: "Vessel departed",
  vessel_arrived: "Vessel arrived",
  vessel_discharged: "Discharged from vessel",
  transshipment_arrived: "Transshipment arrival",
  transshipment_departed: "Transshipment departure",
  transshipment_discharged: "Transshipment discharge",
  transshipment_loaded: "Transshipment load",
  empty_out: "Empty gate-out to shipper",
  full_in: "Gate-in full at terminal",
  full_out: "Gate-out full",
  empty_in: "Empty return",
  rail_departed: "Rail departed",
  rail_arrived: "Rail arrived",
  rail_loaded: "Loaded on rail",
  rail_unloaded: "Unloaded from rail",
  estimated_arrival: "Estimated arrival",
  arrived_at_destination: "Arrival at destination",
};

function prettify(name: string): string {
  const key = name.split(".").pop() ?? name;
  return EVENT_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Bucket an event name into a DCSA event category. */
function categoryOf(name: string): DcsaEventType {
  const n = name.toLowerCase();
  if (/(empty|full|gate|seal)/.test(n)) return "EQUIPMENT";
  if (/(vessel|rail|transship|load|discharg|depart|arriv)/.test(n)) return "TRANSPORT";
  return "SHIPMENT";
}

function toDate(v: unknown): Date | undefined {
  if (typeof v !== "string" || !v) return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d;
}

const included = (body: Json): Json[] => (Array.isArray(body?.included) ? body.included : []);
const byType = (body: Json, type: string): Json[] => included(body).filter((o) => o?.type === type);

export function normalizeTerminal49(body: Json): NormalizedWebhook {
  const eventName: string = body?.data?.attributes?.event ?? body?.data?.type ?? "unknown";

  const shipment = byType(body, "shipment")[0];
  const trackingRequest = byType(body, "tracking_request")[0];
  const containers = byType(body, "container");
  const transportEvents = byType(body, "transport_event");

  const sa = shipment?.attributes ?? {};
  const ta = trackingRequest?.attributes ?? {};

  const reference: string | null =
    sa.bill_of_lading_number ??
    sa.normalized_number ??
    ta.request_number ??
    containers[0]?.attributes?.number ??
    null;

  const requestType: string | undefined = ta.request_type;
  const referenceType: NormalizedWebhook["referenceType"] =
    requestType === "container"
      ? "container"
      : requestType === "booking_number"
        ? "booking"
        : reference
          ? "bl"
          : null;

  const shipmentPatch: NormalizedWebhook["shipmentPatch"] = {};
  const eta = toDate(sa.pod_eta ?? sa.estimated_arrival_at ?? sa.pod_arrived_at);
  if (eta) shipmentPatch.carrierEta = eta;
  if (sa.pol_name || sa.port_of_lading_name) shipmentPatch.originUnlocode = sa.pol_name ?? sa.port_of_lading_name;
  if (sa.pod_name || sa.port_of_discharge_name) shipmentPatch.destUnlocode = sa.pod_name ?? sa.port_of_discharge_name;
  if (sa.pod_vessel_name) shipmentPatch.vesselName = sa.pod_vessel_name;
  if (sa.pod_voyage_number) shipmentPatch.voyage = sa.pod_voyage_number;
  if (eventName.includes("tracking_request.succeeded")) shipmentPatch.status = "In transit";
  if (eventName.includes("tracking_request.failed")) shipmentPatch.status = "Tracking failed";

  const containerRows = containers
    .map((c) => ({
      number: c?.attributes?.number as string,
      isoSizeType: (c?.attributes?.equipment_type ?? c?.attributes?.equipment_length) as
        | string
        | undefined,
    }))
    .filter((c) => !!c.number);

  const events: NormalizedEvent[] = transportEvents
    .map((te, i): NormalizedEvent | null => {
      const a = te?.attributes ?? {};
      const name: string = a.event ?? a.name ?? eventName;
      const actual = toDate(a.actual_at ?? a.timestamp);
      const estimated = toDate(a.estimated_at);
      const when = actual ?? estimated ?? toDate(a.created_at);
      if (!when) return null;
      const classifier: EventStatus = actual ? "ACT" : estimated ? "EST" : "PLN";
      return {
        providerEventId: `${te?.id ?? body?.data?.id}:${i}`,
        eventType: categoryOf(name),
        classifier,
        eventCode: name,
        description: prettify(name),
        locationUnlocode: a.location_locode ?? a.port_name ?? a.location_name ?? undefined,
        eventDateTime: when.toISOString(),
        equipmentNumber: a.container_number ?? undefined,
        vesselName: a.vessel_name ?? undefined,
        voyage: a.voyage_number ?? undefined,
      };
    })
    .filter((e): e is NormalizedEvent => e !== null);

  return {
    eventName,
    reference: reference ? String(reference).toUpperCase().replace(/\s+/g, "") : null,
    referenceType,
    scac: sa.shipping_line_scac ?? ta.scac ?? null,
    shipmentPatch,
    containers: containerRows,
    events,
  };
}
