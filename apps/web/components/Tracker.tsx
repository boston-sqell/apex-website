"use client";

import { useState } from "react";
import { detectType } from "@apex/iso6346";
import type { Shipment } from "@/lib/tracking";
import ShipmentResult from "./ShipmentResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CARRIERS = [
  ["auto", "Auto-detect carrier"],
  ["MAEU", "Maersk"],
  ["MSCU", "MSC"],
  ["CMDU", "CMA CGM"],
  ["HLCU", "Hapag-Lloyd"],
  ["ONEY", "ONE"],
  ["COSU", "COSCO"],
  ["EGLV", "Evergreen"],
] as const;

const DEMOS = ["MSCU1234566", "MAEU765432190"] as const;

export default function Tracker() {
  const [ref, setRef] = useState("");
  const [carrier, setCarrier] = useState("auto");
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const detection = detectType(ref);
  let detectLabel = "";
  let detectClass = "";
  if (detection.type === "container") {
    detectLabel = detection.valid ? "✓ Container" : "✕ Check digit";
    detectClass = detection.valid ? "ok" : "bad";
  } else if (detection.type === "bl") detectLabel = "B/L";
  else if (detection.type === "booking") detectLabel = "Booking";
  else if (detection.type === "unknown") detectLabel = "Reference";

  async function run(value: string) {
    const v = value.trim();
    setShipment(null);
    setError(null);
    if (!v) {
      setError("Enter a container, B/L, or booking reference to continue.");
      return;
    }
    // Client-side ISO 6346 gate before hitting the API (server re-validates).
    const d = detectType(v);
    if (d.type === "container" && d.valid === false) {
      setError("That container number fails ISO 6346 check-digit validation. Please re-check the 11 characters.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/track/${encodeURIComponent(v)}`);
      const json = await res.json();
      if (json.ok) setShipment(json.shipment as Shipment);
      else setError(json.error as string);
    } catch {
      setError("Something went wrong reaching the tracking service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <form
        className="tracker"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(ref);
        }}
      >
        <div className="tracker__row">
          <div className="tracker__input">
            <Input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. MSCU1234566"
              aria-label="Container, B/L, or booking reference"
              className="uppercase tracking-[.04em] tabular-nums"
            />
            <span className={`tracker__detect ${detectClass}`}>{detectLabel}</span>
          </div>
          <Select value={carrier} onValueChange={setCarrier}>
            <SelectTrigger aria-label="Carrier" className="min-w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CARRIERS.map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="submit" disabled={loading}>
            {loading ? "Searching…" : "Track"}
          </Button>
        </div>
        <p className="tracker__hint" role="status" aria-live="polite">
          Try the demo references:{" "}
          {DEMOS.map((demo, i) => (
            <span key={demo}>
              {i > 0 && " · "}
              <button
                type="button"
                className="linkbtn"
                onClick={() => {
                  setRef(demo);
                  run(demo);
                }}
              >
                {demo}
              </button>
            </span>
          ))}
        </p>
      </form>

      {error && (
        <div className="result err" role="alert">
          <strong>No result.</strong> {error}
        </div>
      )}
      {shipment && <ShipmentResult d={shipment} fullViewHref={`/track/${shipment.ref}`} />}
    </>
  );
}
