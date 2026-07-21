/**
 * DCSA-aligned tracking event store (Drizzle schema).
 *
 * Models DCSA Track & Trace 3.0 normalized relationally so events from 30+
 * carriers (via Terminal49 now, ShipsGo later) land in one shape:
 *
 *   shipments 1───* equipment
 *   shipments 1───* transport_calls
 *   shipments 1───* tracking_events *───1 equipment (nullable)
 *                                    *───1 transport_calls (nullable)
 *
 * `tracking_events.provider_event_id` is UNIQUE → webhook writes are
 * idempotent (webhooks are at-least-once; replays upsert harmlessly).
 * `webhook_events` is the raw audit / dead-letter log — every inbound webhook
 * is persisted here before normalization, so nothing is ever lost.
 */

import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const eventClassifier = pgEnum("event_classifier", ["PLN", "EST", "ACT"]);
export const eventType = pgEnum("event_type", ["SHIPMENT", "TRANSPORT", "EQUIPMENT"]);
export const referenceType = pgEnum("reference_type", ["container", "bl", "booking"]);

/** The legal / booking unit (keyed by B/L, booking, or a single container). */
export const shipments = pgTable(
  "shipments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: text("reference").notNull(),
    referenceType: referenceType("reference_type").notNull(),
    carrierScac: text("carrier_scac"),
    kind: text("kind"), // display label, e.g. "Container · 40′ HC"
    status: text("status"),
    delayed: boolean("delayed").default(false).notNull(),
    originUnlocode: text("origin_unlocode"),
    destUnlocode: text("dest_unlocode"),
    transshipUnlocode: text("transship_unlocode"),
    carrierEta: timestamp("carrier_eta", { withTimezone: true }),
    previousEta: timestamp("previous_eta", { withTimezone: true }),
    vesselName: text("vessel_name"),
    voyage: text("voyage"),
    // AIS position freshness — powers the honest "AIS position N min ago" badge.
    aisPositionAt: timestamp("ais_position_at", { withTimezone: true }),
    provider: text("provider").notNull().default("mock"),
    providerShipmentId: text("provider_shipment_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    referenceIdx: uniqueIndex("shipments_reference_idx").on(t.reference),
    providerShipmentIdx: index("shipments_provider_shipment_idx").on(t.providerShipmentId),
  }),
);

/** Physical containers — many per shipment for a Master B/L. */
export const equipment = pgTable(
  "equipment",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipmentId: uuid("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    containerNumber: text("container_number").notNull(),
    isoSizeType: text("iso_size_type"),
    sealNumber: text("seal_number"),
  },
  (t) => ({
    containerIdx: index("equipment_container_idx").on(t.containerNumber),
    shipmentIdx: index("equipment_shipment_idx").on(t.shipmentId),
  }),
);

/** A vessel's call at a location — the DCSA anchor for vessel/voyage/location. */
export const transportCalls = pgTable(
  "transport_calls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipmentId: uuid("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    locationUnlocode: text("location_unlocode"),
    facility: text("facility"),
    vesselImo: text("vessel_imo"),
    vesselName: text("vessel_name"),
    voyage: text("voyage"),
    sequence: integer("sequence"),
    plannedAt: timestamp("planned_at", { withTimezone: true }),
    estimatedAt: timestamp("estimated_at", { withTimezone: true }),
    actualAt: timestamp("actual_at", { withTimezone: true }),
  },
  (t) => ({
    shipmentIdx: index("transport_calls_shipment_idx").on(t.shipmentId),
  }),
);

/** The immutable event log — everything the UI timeline renders. */
export const trackingEvents = pgTable(
  "tracking_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipmentId: uuid("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    transportCallId: uuid("transport_call_id").references(() => transportCalls.id, {
      onDelete: "set null",
    }),
    eventType: eventType("event_type").notNull(),
    classifier: eventClassifier("classifier").notNull(), // PLN | EST | ACT
    eventCode: text("event_code"),
    description: text("description").notNull(),
    locationUnlocode: text("location_unlocode"),
    eventDateTime: timestamp("event_datetime", { withTimezone: true }).notNull(),
    // UNIQUE — idempotent webhook writes. Null allowed for locally-seeded rows.
    providerEventId: text("provider_event_id"),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    providerEventIdx: uniqueIndex("tracking_events_provider_event_idx").on(t.providerEventId),
    shipmentTimeIdx: index("tracking_events_shipment_time_idx").on(t.shipmentId, t.eventDateTime),
  }),
);

/**
 * Raw inbound webhook log — audit trail + dead-letter. Every verified webhook
 * is written here (idempotent on event_id) BEFORE normalization, so an
 * imperfect mapper never loses data: unprocessed/errored rows can be replayed.
 */
export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull().default("terminal49"),
    eventId: text("event_id"), // provider's event/notification id — dedup key
    eventType: text("event_type"),
    payload: jsonb("payload").notNull(),
    processed: boolean("processed").default(false).notNull(),
    error: text("error"),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    eventIdIdx: uniqueIndex("webhook_events_event_id_idx").on(t.eventId),
  }),
);

export type ShipmentRow = typeof shipments.$inferSelect;
export type EquipmentRow = typeof equipment.$inferSelect;
export type TransportCallRow = typeof transportCalls.$inferSelect;
export type TrackingEventRow = typeof trackingEvents.$inferSelect;
export type WebhookEventRow = typeof webhookEvents.$inferSelect;
