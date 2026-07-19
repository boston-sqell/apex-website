import type { Shipment } from "@/lib/tracking";
import { Badge } from "@/components/ui/badge";

function rel(min: number): string {
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
}

function MapGraphic() {
  return (
    <svg className="mapline" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M30 170 C 120 120, 200 150, 280 90 S 360 60, 380 70"
        fill="none"
        stroke="rgba(34,211,238,.7)"
        strokeWidth="2.5"
        strokeDasharray="6 8"
      />
      <circle cx="30" cy="170" r="5" fill="#2dd4a8" />
      <circle cx="380" cy="70" r="5" fill="#ffb347" />
      <g transform="translate(250,104)">
        <path d="M-14 0 L14 0 L9 9 L-9 9 Z" fill="#eaf2fb" />
        <rect x="-11" y="-8" width="22" height="8" fill="#ff6a00" />
      </g>
    </svg>
  );
}

/**
 * Presentational shipment result — shared by the in-place tracker and the
 * shareable /track/[ref] page. Distinguishes planned/estimated/actual, shows
 * the route map with an honest AIS staleness badge, and the ETA revision.
 */
export default function ShipmentResult({
  d,
  fullViewHref,
}: {
  d: Shipment;
  fullViewHref?: string;
}) {
  const meta: [string, string][] = [
    ["Origin", d.origin],
    ["Destination", d.dest],
    ["Transshipment", d.transship],
    ["Vessel / voyage", d.vessel],
    ["Carrier ETA", d.eta],
    ["Previous ETA", d.etaWas],
  ];
  return (
    <div className="result">
      <div className="result__head">
        <span className="result__ref">{d.ref}</span>
        <Badge variant="outline">{d.kind}</Badge>
        <Badge variant="outline">{d.carrier}</Badge>
        <Badge variant={d.delayed ? "delayed" : "status"}>{d.status}</Badge>
        <span className="result__updated">Last updated {rel(d.updatedMin)}</span>
      </div>
      <div className="result__body">
        <div>
          <dl className="result__meta">
            {meta.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <ol className="timeline">
            {d.events.map((ev, i) => (
              <li key={i} className={ev.status === "ACT" ? "act" : ev.status === "EST" ? "est" : ""}>
                <span className="t-when">{ev.when}</span>
                <div className="t-what">
                  {ev.what}
                  <span className={`t-tag ${ev.status}`}>{ev.status}</span>
                </div>
                <div className="t-where">{ev.where}</div>
              </li>
            ))}
          </ol>
        </div>
        <div className="result__map">
          <span className="stale">AIS position {rel(d.staleMin)}</span>
          <MapGraphic />
        </div>
      </div>
      <div className="result__foot">
        <span>Source: normalized event store (demo) · planned / estimated / actual distinguished</span>
        {fullViewHref && (
          <a className="linkbtn" href={fullViewHref}>
            Open full view → {fullViewHref}
          </a>
        )}
      </div>
    </div>
  );
}
