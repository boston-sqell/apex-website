import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { normalizeTerminal49 } from "@/lib/webhook/terminal49-map";

/**
 * POST /api/webhooks/terminal49
 *
 * Raw-capture-first receiver:
 *   1. Verify the HMAC-SHA256 signature (X-T49-Webhook-Signature).
 *   2. Persist the raw event to `webhook_events` (idempotent on event id) —
 *      nothing is ever lost, even if normalization is imperfect.
 *   3. Normalize into the DCSA store (shipment patch + equipment + events),
 *      all idempotent. Errors are recorded on the raw row, not thrown away.
 *   4. Always 200 on a verified event so Terminal49 doesn't retry forever.
 */
export const runtime = "nodejs";

function verifySignature(raw: string, header: string | null): boolean {
  const secret = process.env.TERMINAL49_WEBHOOK_SECRET;
  // If no secret is configured yet (early dev), accept but treat as unverified.
  if (!secret) return true;
  if (!header) return false;
  const digest = crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  const provided = header.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(digest, "hex");
  const b = Buffer.from(provided, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-t49-webhook-signature");

  if (!verifySignature(raw, sig)) {
    return NextResponse.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const b = body as { data?: { id?: string; attributes?: { event?: string } } };
  const eventId = b?.data?.id ?? null;
  const eventName = b?.data?.attributes?.event ?? null;
  const db = getDb();

  // 2. Idempotent raw persistence. Empty return ⇒ duplicate delivery.
  const inserted = await db
    .insert(schema.webhookEvents)
    .values({ provider: "terminal49", eventId, eventType: eventName, payload: body })
    .onConflictDoNothing({ target: schema.webhookEvents.eventId })
    .returning({ id: schema.webhookEvents.id });

  if (inserted.length === 0) {
    return NextResponse.json({ ok: true, dedup: true });
  }
  const rawRowId = inserted[0]!.id;

  // 3. Normalize + apply.
  try {
    await applyEvent(db, body);
    await db
      .update(schema.webhookEvents)
      .set({ processed: true })
      .where(eq(schema.webhookEvents.id, rawRowId));
  } catch (err) {
    await db
      .update(schema.webhookEvents)
      .set({ error: String(err instanceof Error ? err.message : err) })
      .where(eq(schema.webhookEvents.id, rawRowId));
    // Still 200: the raw event is safely stored for replay/refinement.
  }

  return NextResponse.json({ ok: true });
}

async function applyEvent(db: ReturnType<typeof getDb>, body: unknown) {
  const n = normalizeTerminal49(body);
  if (!n.reference) return; // nothing to key on (e.g. bare ping) — raw row kept.

  // Resolve or create the shipment.
  const existing = (
    await db
      .select()
      .from(schema.shipments)
      .where(eq(schema.shipments.reference, n.reference))
      .limit(1)
  )[0];

  let shipmentId: string;
  if (existing) {
    shipmentId = existing.id;
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (n.shipmentPatch.status) set.status = n.shipmentPatch.status;
    if (n.shipmentPatch.vesselName) set.vesselName = n.shipmentPatch.vesselName;
    if (n.shipmentPatch.voyage) set.voyage = n.shipmentPatch.voyage;
    if (n.shipmentPatch.originUnlocode) set.originUnlocode = n.shipmentPatch.originUnlocode;
    if (n.shipmentPatch.destUnlocode) set.destUnlocode = n.shipmentPatch.destUnlocode;
    if (n.scac) set.carrierScac = n.scac;
    if (n.shipmentPatch.carrierEta) {
      const newEta = n.shipmentPatch.carrierEta;
      if (existing.carrierEta && existing.carrierEta.getTime() !== newEta.getTime()) {
        set.previousEta = existing.carrierEta;
        set.delayed = newEta.getTime() > existing.carrierEta.getTime();
      }
      set.carrierEta = newEta;
    }
    await db.update(schema.shipments).set(set).where(eq(schema.shipments.id, shipmentId));
  } else {
    const [ins] = await db
      .insert(schema.shipments)
      .values({
        reference: n.reference,
        referenceType: n.referenceType ?? "bl",
        provider: "terminal49",
        carrierScac: n.scac ?? undefined,
        status: n.shipmentPatch.status ?? "In transit",
        vesselName: n.shipmentPatch.vesselName,
        voyage: n.shipmentPatch.voyage,
        originUnlocode: n.shipmentPatch.originUnlocode,
        destUnlocode: n.shipmentPatch.destUnlocode,
        carrierEta: n.shipmentPatch.carrierEta,
      })
      .returning({ id: schema.shipments.id });
    shipmentId = ins!.id;
  }

  // Upsert equipment (containers) — dedup by (shipment, container_number).
  for (const c of n.containers) {
    const dup = (
      await db
        .select({ id: schema.equipment.id })
        .from(schema.equipment)
        .where(
          and(
            eq(schema.equipment.shipmentId, shipmentId),
            eq(schema.equipment.containerNumber, c.number),
          ),
        )
        .limit(1)
    )[0];
    if (!dup) {
      await db.insert(schema.equipment).values({
        shipmentId,
        containerNumber: c.number,
        isoSizeType: c.isoSizeType,
      });
    }
  }

  // Insert events — idempotent on provider_event_id, PLUS a content-guard so
  // the same milestone can never double up even across sources/re-tests
  // (same shipment + timestamp + description = the same real-world event).
  for (const e of n.events) {
    const when = new Date(e.eventDateTime);
    const dup = (
      await db
        .select({ id: schema.trackingEvents.id })
        .from(schema.trackingEvents)
        .where(
          and(
            eq(schema.trackingEvents.shipmentId, shipmentId),
            eq(schema.trackingEvents.eventDateTime, when),
            eq(schema.trackingEvents.description, e.description),
          ),
        )
        .limit(1)
    )[0];
    if (dup) continue; // identical milestone already recorded — skip

    await db
      .insert(schema.trackingEvents)
      .values({
        shipmentId,
        eventType: e.eventType,
        classifier: e.classifier,
        eventCode: e.eventCode,
        description: e.description,
        locationUnlocode: e.locationUnlocode,
        eventDateTime: when,
        providerEventId: e.providerEventId,
      })
      .onConflictDoNothing({ target: schema.trackingEvents.providerEventId });
  }
}
