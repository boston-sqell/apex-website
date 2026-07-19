"use client";

import { VOYAGE_STATIONS } from "@/lib/voyage";

export default function VoyageRail({ active, progress }: { active: number; progress: number }) {
  return (
    <>
      <nav className="voyage-rail" aria-label="Journey progress">
        <div className="voyage-rail__line" aria-hidden="true">
          <span className="voyage-rail__fill" style={{ height: `${progress * 100}%` }} />
        </div>
        <ol className="voyage-rail__nodes">
          {VOYAGE_STATIONS.map((station, index) => (
            <li key={station.id} className={index <= active ? "is-on" : ""}>
              <a href={`#${station.id}`} aria-current={index === active ? "step" : undefined}>
                <span className="sr-only">Go to {station.label}</span>
                <span className="voyage-rail__label" aria-hidden="true">{station.label}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="voyage-mobile-progress" role="status" aria-live="polite">
        <span>
          {String(active + 1).padStart(2, "0")} / {String(VOYAGE_STATIONS.length).padStart(2, "0")}
        </span>
        {VOYAGE_STATIONS[active]?.label}
      </div>
    </>
  );
}
