import Voyage from "@/components/Voyage";
import Counters from "@/components/Counters";
import ContactForm from "@/components/ContactForm";
import Tracker from "@/components/Tracker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BellRing, ClipboardCheck, Plane, Ship, Truck, Warehouse } from "lucide-react";

const SERVICES = [
  {
    icon: Ship,
    title: "FCL / LCL Ocean",
    body: "Full- and less-than-container ocean freight with container-level milestone tracking across all major alliances.",
  },
  {
    icon: Plane,
    title: "Air Freight",
    body: "Time-critical airfreight with AWB-linked status and consolidated visibility beside your ocean moves.",
  },
  {
    icon: ClipboardCheck,
    title: "Customs Brokerage",
    body: "Clearance handled in step with the shipment timeline, with hold and release flags surfaced early.",
  },
  {
    icon: Truck,
    title: "Inland Drayage",
    body: "First- and last-mile inland moves stitched onto the same journey — no visibility gap at the port fence.",
  },
  {
    icon: Warehouse,
    title: "Warehousing",
    body: "Bonded and general storage with gate-in / gate-out events and empty-return deadline watchdogs.",
  },
  {
    icon: BellRing,
    title: "Exception Management",
    body: "Rolled cargo, unexpected transshipment, and D&D deadlines flagged by an engine, not a spreadsheet.",
  },
];

const OFFICES = [
  ["Rotterdam", "Wilhelminakade 909 · +31 10 000 0000"],
  ["Singapore", "1 Marina Blvd · +65 6000 0000"],
  ["Los Angeles", "Terminal Island Fwy · +1 310 000 0000"],
];

export default function Home() {
  return (
    <Voyage>
      <section className="station station--hero" id="home" aria-labelledby="home-h">
        <div className="wrap hero__inner">
          <p className="eyebrow reveal">Modern · Reliable · Connected · Built to Deliver</p>
          <h1 id="home-h" className="reveal" tabIndex={-1}>
            Logistics That Moves
            <br />
            <span className="accgrad">Your World Forward</span>
          </h1>
          <p className="lede reveal">
            End-to-end logistics solutions with speed, visibility, and care — delivered globally. From the gantry crane
            at origin to the gate-out at destination, in one honest timeline.
          </p>
          <div className="hero__actions reveal">
            <Button asChild size="lg">
              <a href="#contact">Get a Quote</a>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <a href="#tracking">Track a Shipment</a>
            </Button>
          </div>
          <p className="hero__hint reveal" aria-hidden="true">
            Scroll to begin the voyage ↓
          </p>
        </div>
      </section>

      <section className="station" id="about" aria-labelledby="about-h">
        <div className="wrap">
          <p className="eyebrow reveal">02 — About us</p>
          <h2 id="about-h" className="reveal" tabIndex={-1}>
            Built for the people who own the exception, not the average.
          </h2>
          <p className="lede reveal">
            We normalize carrier, terminal, and vessel data into a single DCSA Track &amp; Trace–aligned event store — so
            planned, estimated, and actual are never confused, and an ETA change is history you can audit, not a number
            that silently moved.
          </p>
          <Counters />
        </div>
      </section>

      <section className="station" id="services" aria-labelledby="services-h">
        <div className="wrap">
          <p className="eyebrow reveal">03 — Services</p>
          <h2 id="services-h" className="reveal" tabIndex={-1}>
            Door to door, and every leg between.
          </h2>
          <div className="cards">
            {SERVICES.map(({ icon: Icon, title, body }) => (
              <Card
                key={title}
                className="reveal p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/50 hover:bg-[rgba(36,54,90,.5)]"
              >
                <Icon className="card__ico" aria-hidden="true" strokeWidth={1.8} />
                <h3 className="mb-2 mt-3 text-lg font-semibold">{title}</h3>
                <p className="m-0 text-[.95rem] text-muted-foreground">{body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="station" id="contact" aria-labelledby="contact-h">
        <div className="wrap contact__grid">
          <div>
            <p className="eyebrow reveal">04 — Contact us</p>
            <h2 id="contact-h" className="reveal" tabIndex={-1}>
              Talk to a person who knows your lane.
            </h2>
            <p className="lede reveal">
              Tell us your carrier mix and monthly volume and we&apos;ll map the fastest route to live visibility.
            </p>
            <ul className="offices reveal">
              {OFFICES.map(([city, detail]) => (
                <li key={city}>
                  <b>{city}</b>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
          <ContactForm />
        </div>
      </section>

      <section className="station station--track" id="tracking" aria-labelledby="track-h">
        <div className="wrap">
          <p className="eyebrow reveal">05 — Live tracking</p>
          <h2 id="track-h" className="reveal" tabIndex={-1}>
            The journey ends where visibility begins.
          </h2>
          <p className="lede reveal">
            Enter a container number (ISO 6346), a bill of lading, or a booking reference. No login required.
          </p>
          <Tracker />
        </div>
      </section>
    </Voyage>
  );
}
