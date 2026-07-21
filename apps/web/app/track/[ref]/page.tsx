import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { detectType } from "@apex/iso6346";
import { lookup } from "@/lib/tracking";
import ShipmentResult from "@/components/ShipmentResult";

/**
 * Shareable, server-rendered deep-link view for a single shipment.
 * ISO 6346 validation runs before lookup; unknown/invalid refs 404.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ ref: string }>;
}): Promise<Metadata> {
  const { ref } = await params;
  const d = await lookup(detectType(ref).value);
  return {
    title: d ? `${d.ref} · ${d.status} — Apex Logistics` : "Shipment not found — Apex Logistics",
    robots: { index: false }, // deep-links are shareable but not for indexing
  };
}

export default async function TrackPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const detection = detectType(ref);
  if (detection.type === "container" && detection.valid === false) notFound();
  const shipment = await lookup(detection.value);
  if (!shipment) notFound();

  return (
    <main className="trackpage">
      <div className="wrap">
        <a className="backlink" href="/#tracking">
          ← Track another shipment
        </a>
        <ShipmentResult d={shipment} />
      </div>
    </main>
  );
}
