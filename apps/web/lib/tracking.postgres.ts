/**
 * PostgresTrackingProvider — the live implementation of the `TrackingProvider`
 * seam. Reads the DCSA-normalized event store and folds it into the `Shipment`
 * view type the UI already renders.
 *
 * Phase 1: the READ path (`lookup`).
 * Phase 2: `register()` — create a Terminal49 tracking request so events start
 *   flowing to /api/webhooks/terminal49, and stamp a local shipment shell.
 */

import { asc, desc, eq } from "drizzle-orm";
import { detectType } from "@apex/iso6346";
import { getDb, schema } from "./db/client";
import { createTrackingRequest, toT49RequestType } from "./terminal49";
import type { Shipment, TrackingEvent, EventStatus } from "./tracking.types";
import type { TrackingProvider, RegisterResult, RegisterOptions } from "./tracking.provider";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Jul 09, 08:12" — compact UTC display. Carrier-local TZ is a later refinement. */
function fmtWhen(d: Date | null): string {
  if (!d) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()]} ${p(d.getUTCDate())}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** "2026-08-02 14:00 UTC" — full ETA display. */
function fmtEta(d: Date | null): string {
  if (!d) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

function minsSince(d: Date | null): number {
  if (!d) return 0;
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
}

function refKind(ref: string): "container" | "bl" | "booking" {
  const t = detectType(ref).type;
  if (t === "container") return "container";
  // A bare all-numeric reference is, in freight practice, almost always a
  // Bill of Lading rather than a booking — so prefer bl for those.
  if (t === "booking") return /^\d+$/.test(ref.trim()) ? "bl" : "booking";
  return "bl";
}

export class PostgresTrackingProvider implements TrackingProvider {
  readonly name = "postgres";

  async lookup(ref: string): Promise<Shipment | null> {
    const key = (ref ?? "").toUpperCase().replace(/\s+/g, "");
    if (!key) return null;
    const db = getDb();

    const [s] = await db
      .select()
      .from(schema.shipments)
      .where(eq(schema.shipments.reference, key))
      .limit(1);
    if (!s) return null;

    const evRows = await db
      .select()
      .from(schema.trackingEvents)
      .where(eq(schema.trackingEvents.shipmentId, s.id))
      .orderBy(asc(schema.trackingEvents.eventDateTime));

    const events: TrackingEvent[] = evRows.map((e) => ({
      status: e.classifier as EventStatus,
      when: fmtWhen(e.eventDateTime),
      what: e.description,
      where: e.locationUnlocode ?? "",
    }));

    const [latest] = await db
      .select({ receivedAt: schema.trackingEvents.receivedAt })
      .from(schema.trackingEvents)
      .where(eq(schema.trackingEvents.shipmentId, s.id))
      .orderBy(desc(schema.trackingEvents.receivedAt))
      .limit(1);

    const updatedMin = minsSince(latest?.receivedAt ?? s.updatedAt);
    const staleMin = minsSince(s.aisPositionAt ?? latest?.receivedAt ?? s.updatedAt);

    return {
      ref: s.reference,
      kind: s.kind ?? "",
      carrier: s.carrierScac ?? "",
      status: s.status ?? "",
      delayed: s.delayed,
      updatedMin,
      staleMin,
      origin: s.originUnlocode ?? "",
      dest: s.destUnlocode ?? "",
      transship: s.transshipUnlocode ?? "—",
      eta: fmtEta(s.carrierEta),
      etaWas: fmtEta(s.previousEta),
      vessel: [s.vesselName, s.voyage].filter(Boolean).join(" / "),
      events,
    };
  }

  /**
   * Ask Terminal49 to begin tracking a reference, and stamp a local shipment
   * shell so the UI can show a "tracking is being set up" state immediately.
   * Real milestones arrive later via the webhook receiver.
   */
  async register(ref: string, opts: RegisterOptions = {}): Promise<RegisterResult> {
    const key = (ref ?? "").toUpperCase().replace(/\s+/g, "");
    if (!key) return { ok: false, error: "Empty reference." };

    const kind = opts.type ?? refKind(key);
    const t49 = await createTrackingRequest({
      requestNumber: key,
      requestType: toT49RequestType(kind),
      scac: opts.scac,
    });
    if (!t49.ok) return { ok: false, error: t49.error ?? "Terminal49 request failed." };

    const db = getDb();
    await db
      .insert(schema.shipments)
      .values({
        reference: key,
        referenceType: kind,
        provider: "terminal49",
        providerShipmentId: t49.trackingRequestId ?? null,
        status: "Tracking requested",
      })
      .onConflictDoUpdate({
        target: schema.shipments.reference,
        set: {
          provider: "terminal49",
          providerShipmentId: t49.trackingRequestId ?? null,
          updatedAt: new Date(),
        },
      });

    return { ok: true, providerShipmentId: t49.trackingRequestId };
  }
}
