/**
 * Mock tracking provider — stands in for the normalized DCSA event store and
 * the `TrackingProvider` abstraction. Swap `lookup()` for a call to the NestJS
 * API when the backend lands; the shape below mirrors what the real endpoint
 * will return.
 */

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

const SHIPMENTS: Record<string, Shipment> = {
  MSCU1234566: {
    ref: "MSCU1234566",
    kind: "Container · 40′ HC",
    carrier: "MSC",
    status: "In transit",
    delayed: false,
    updatedMin: 47,
    staleMin: 47,
    origin: "Rotterdam (NLRTM)",
    dest: "Singapore (SGSIN)",
    transship: "Tanger Med (MAPTM)",
    eta: "2026-08-02 14:00 SGT",
    etaWas: "2026-07-31 09:00 SGT",
    vessel: "MSC ISABELLA / voyage 431W",
    events: [
      { status: "ACT", when: "Jul 09, 08:12", what: "Empty gate-out to shipper", where: "Rotterdam" },
      { status: "ACT", when: "Jul 12, 15:40", what: "Gate-in full at terminal", where: "Rotterdam · ECT Delta" },
      { status: "ACT", when: "Jul 14, 03:20", what: "Loaded on vessel", where: "Rotterdam" },
      { status: "ACT", when: "Jul 18, 22:05", what: "Vessel departed", where: "Rotterdam" },
      { status: "EST", when: "Jul 24, ~11:00", what: "Transshipment discharge", where: "Tanger Med" },
      { status: "PLN", when: "Aug 02, 14:00", what: "Arrival at destination", where: "Singapore" },
    ],
  },
  MAEU765432190: {
    ref: "MAEU765432190",
    kind: "Bill of Lading · 2 containers",
    carrier: "Maersk",
    status: "Delayed",
    delayed: true,
    updatedMin: 12,
    staleMin: 118,
    origin: "Los Angeles (USLAX)",
    dest: "Yokohama (JPYOK)",
    transship: "—",
    eta: "2026-07-29 06:30 JST",
    etaWas: "2026-07-26 06:30 JST",
    vessel: "MAERSK EINDHOVEN / voyage 118E",
    events: [
      { status: "ACT", when: "Jul 05, 10:00", what: "Booking confirmed", where: "Los Angeles" },
      { status: "ACT", when: "Jul 10, 19:30", what: "Loaded on vessel", where: "Los Angeles · Pier 400" },
      { status: "ACT", when: "Jul 11, 04:15", what: "Vessel departed", where: "Los Angeles" },
      { status: "EST", when: "Jul 29, ~06:30", what: "Arrival (revised +3d)", where: "Yokohama" },
    ],
  },
};

/** Look up a normalized shipment by reference. Returns null when unknown. */
export function lookup(ref: string): Shipment | null {
  const key = (ref ?? "").toUpperCase().replace(/\s+/g, "");
  return SHIPMENTS[key] ?? null;
}
