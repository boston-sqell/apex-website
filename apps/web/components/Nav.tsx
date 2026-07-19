"use client";

import { useEffect, useState } from "react";
import { VOYAGE_STATIONS } from "@/lib/voyage";

export default function Nav({ active, solid }: { active: number; solid: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [active]);
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <header className={`nav${solid || open ? " is-solid" : ""}`}>
      <a className="brand" href="#home" aria-label="Apex Logistics home">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 3 L29 27 H3 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
          <path d="M16 12 L22 24 H10 Z" fill="currentColor" />
        </svg>
        <span>
          APEX<b>LOGISTICS</b>
        </span>
      </a>

      <nav className="nav__links" aria-label="Primary">
        {VOYAGE_STATIONS.map((station, index) => (
          <a
            key={station.id}
            href={`#${station.id}`}
            className={active === index ? "is-current" : ""}
            aria-current={active === index ? "page" : undefined}
          >
            {station.label}
          </a>
        ))}
      </nav>

      <div className="nav__actions">
        <a href="#contact" className="btn btn--cta">Get a Quote</a>
        <button
          className="nav__menu"
          type="button"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {open && (
        <nav className="nav__mobile" id="mobile-navigation" aria-label="Mobile primary">
          {VOYAGE_STATIONS.map((station, index) => (
            <a
              key={station.id}
              href={`#${station.id}`}
              aria-current={active === index ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              {station.label}
            </a>
          ))}
          <a className="nav__mobile-cta" href="#contact" onClick={() => setOpen(false)}>
            Get a Quote
          </a>
        </nav>
      )}
    </header>
  );
}
