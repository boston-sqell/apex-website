CREATE TYPE "public"."event_classifier" AS ENUM('PLN', 'EST', 'ACT');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('SHIPMENT', 'TRANSPORT', 'EQUIPMENT');--> statement-breakpoint
CREATE TYPE "public"."reference_type" AS ENUM('container', 'bl', 'booking');--> statement-breakpoint
CREATE TABLE "equipment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipment_id" uuid NOT NULL,
	"container_number" text NOT NULL,
	"iso_size_type" text,
	"seal_number" text
);
--> statement-breakpoint
CREATE TABLE "shipments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"reference_type" "reference_type" NOT NULL,
	"carrier_scac" text,
	"kind" text,
	"status" text,
	"delayed" boolean DEFAULT false NOT NULL,
	"origin_unlocode" text,
	"dest_unlocode" text,
	"transship_unlocode" text,
	"carrier_eta" timestamp with time zone,
	"previous_eta" timestamp with time zone,
	"vessel_name" text,
	"voyage" text,
	"ais_position_at" timestamp with time zone,
	"provider" text DEFAULT 'mock' NOT NULL,
	"provider_shipment_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracking_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipment_id" uuid NOT NULL,
	"equipment_id" uuid,
	"transport_call_id" uuid,
	"event_type" "event_type" NOT NULL,
	"classifier" "event_classifier" NOT NULL,
	"event_code" text,
	"description" text NOT NULL,
	"location_unlocode" text,
	"event_datetime" timestamp with time zone NOT NULL,
	"provider_event_id" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transport_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shipment_id" uuid NOT NULL,
	"location_unlocode" text,
	"facility" text,
	"vessel_imo" text,
	"vessel_name" text,
	"voyage" text,
	"sequence" integer,
	"planned_at" timestamp with time zone,
	"estimated_at" timestamp with time zone,
	"actual_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracking_events" ADD CONSTRAINT "tracking_events_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracking_events" ADD CONSTRAINT "tracking_events_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracking_events" ADD CONSTRAINT "tracking_events_transport_call_id_transport_calls_id_fk" FOREIGN KEY ("transport_call_id") REFERENCES "public"."transport_calls"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transport_calls" ADD CONSTRAINT "transport_calls_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_container_idx" ON "equipment" USING btree ("container_number");--> statement-breakpoint
CREATE INDEX "equipment_shipment_idx" ON "equipment" USING btree ("shipment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shipments_reference_idx" ON "shipments" USING btree ("reference");--> statement-breakpoint
CREATE UNIQUE INDEX "tracking_events_provider_event_idx" ON "tracking_events" USING btree ("provider_event_id");--> statement-breakpoint
CREATE INDEX "tracking_events_shipment_time_idx" ON "tracking_events" USING btree ("shipment_id","event_datetime");--> statement-breakpoint
CREATE INDEX "transport_calls_shipment_idx" ON "transport_calls" USING btree ("shipment_id");