/**
 * Seed the two demo references (MSCU1234566 container, MAEU765432190 B/L) into
 * the live store so the tracker + deep-link demo work identically once you flip
 * TRACKING_PROVIDER=postgres. Idempotent: clears + re-inserts the two demos.
 *
 * Run:  pnpm --filter @apex/web db:seed   (needs DATABASE_URL in apps/web/.env)
 */

import "dotenv/config"; // load apps/web/.env so DATABASE_URL is available
import { eq } from "drizzle-orm";
import { getDb, schema } from "./client";

type SeedEvent = {
  type: "SHIPMENT" | "TRANSPORT" | "EQUIPMENT";
  classifier: "PLN" | "EST" | "ACT";
  description: string;
  location: string;
  at: string; // ISO
};

type SeedShipment = {
  reference: string;
  referenceType: "container" | "bl" | "booking";
  carrierScac: string;
  kind: string;
  status: string;
  delayed: boolean;
  origin: string;
  dest: string;
  transship: string | null;
  carrierEta: string;
  previousEta: string;
  vesselName: string;
  voyage: string;
  aisPositionAt: string;
  events: SeedEvent[];
};

const DEMOS: SeedShipment[] = [
  {
    reference: "MSCU1234566",
    referenceType: "container",
    carrierScac: "MSC",
    kind: "Container · 40′ HC",
    status: "In transit",
    delayed: false,
    origin: "Rotterdam (NLRTM)",
    dest: "Singapore (SGSIN)",
    transship: "Tanger Med (MAPTM)",
    carrierEta: "2026-08-02T14:00:00Z",
    previousEta: "2026-07-31T09:00:00Z",
    vesselName: "MSC ISABELLA",
    voyage: "voyage 431W",
    aisPositionAt: "2026-07-21T08:00:00Z",
    events: [
      { type: "EQUIPMENT", classifier: "ACT", description: "Empty gate-out to shipper", location: "Rotterdam", at: "2026-07-09T08:12:00Z" },
      { type: "EQUIPMENT", classifier: "ACT", description: "Gate-in full at terminal", location: "Rotterdam · ECT Delta", at: "2026-07-12T15:40:00Z" },
      { type: "TRANSPORT", classifier: "ACT", description: "Loaded on vessel", location: "Rotterdam", at: "2026-07-14T03:20:00Z" },
      { type: "TRANSPORT", classifier: "ACT", description: "Vessel departed", location: "Rotterdam", at: "2026-07-18T22:05:00Z" },
      { type: "TRANSPORT", classifier: "EST", description: "Transshipment discharge", location: "Tanger Med", at: "2026-07-24T11:00:00Z" },
      { type: "SHIPMENT", classifier: "PLN", description: "Arrival at destination", location: "Singapore", at: "2026-08-02T14:00:00Z" },
    ],
  },
  {
    reference: "MAEU765432190",
    referenceType: "bl",
    carrierScac: "Maersk",
    kind: "Bill of Lading · 2 containers",
    status: "Delayed",
    delayed: true,
    origin: "Los Angeles (USLAX)",
    dest: "Yokohama (JPYOK)",
    transship: null,
    carrierEta: "2026-07-29T06:30:00Z",
    previousEta: "2026-07-26T06:30:00Z",
    vesselName: "MAERSK EINDHOVEN",
    voyage: "voyage 118E",
    aisPositionAt: "2026-07-21T07:00:00Z",
    events: [
      { type: "SHIPMENT", classifier: "ACT", description: "Booking confirmed", location: "Los Angeles", at: "2026-07-05T10:00:00Z" },
      { type: "TRANSPORT", classifier: "ACT", description: "Loaded on vessel", location: "Los Angeles · Pier 400", at: "2026-07-10T19:30:00Z" },
      { type: "TRANSPORT", classifier: "ACT", description: "Vessel departed", location: "Los Angeles", at: "2026-07-11T04:15:00Z" },
      { type: "SHIPMENT", classifier: "EST", description: "Arrival (revised +3d)", location: "Yokohama", at: "2026-07-29T06:30:00Z" },
    ],
  },
];

async function main() {
  const db = getDb();
  for (const d of DEMOS) {
    // Idempotent: remove any existing shipment with this reference (cascades to events).
    await db.delete(schema.shipments).where(eq(schema.shipments.reference, d.reference));

    const [ins] = await db
      .insert(schema.shipments)
      .values({
        reference: d.reference,
        referenceType: d.referenceType,
        carrierScac: d.carrierScac,
        kind: d.kind,
        status: d.status,
        delayed: d.delayed,
        originUnlocode: d.origin,
        destUnlocode: d.dest,
        transshipUnlocode: d.transship,
        carrierEta: new Date(d.carrierEta),
        previousEta: new Date(d.previousEta),
        vesselName: d.vesselName,
        voyage: d.voyage,
        aisPositionAt: new Date(d.aisPositionAt),
        provider: "seed",
      })
      .returning({ id: schema.shipments.id });

    await db.insert(schema.trackingEvents).values(
      d.events.map((e, i) => ({
        shipmentId: ins!.id,
        eventType: e.type,
        classifier: e.classifier,
        description: e.description,
        locationUnlocode: e.location,
        eventDateTime: new Date(e.at),
        providerEventId: `seed:${d.reference}:${i}`,
      })),
    );
    console.log(`seeded ${d.reference} (${d.events.length} events)`);
  }
  console.log("done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
