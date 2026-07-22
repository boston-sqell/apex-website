import { NextResponse } from "next/server";
import { detectType } from "@apex/iso6346";
import { register } from "@/lib/tracking";

/**
 * POST /api/track/register   body: { "ref": "MSCU1234566" }
 *
 * Explicit, side-effectful action: creates a Terminal49 tracking request so
 * milestones start flowing to /api/webhooks/terminal49. ISO 6346 is validated
 * BEFORE any upstream call so we never spend a provider credit on a malformed
 * container number. Registration is intentionally NOT triggered by GET reads.
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { ref?: string; scac?: string; type?: "container" | "bl" | "booking" }
    | null;
  const detection = detectType(body?.ref ?? "");

  if (detection.type === "empty") {
    return NextResponse.json(
      { ok: false, error: "Enter a container, B/L, or booking reference." },
      { status: 400 },
    );
  }
  if (detection.type === "container" && detection.valid === false) {
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_check_digit",
        error: "That container number fails ISO 6346 check-digit validation.",
      },
      { status: 422 },
    );
  }

  const scac = body?.scac && /^[A-Za-z]{2,4}$/.test(body.scac) ? body.scac.toUpperCase() : undefined;
  const type =
    body?.type === "container" || body?.type === "bl" || body?.type === "booking"
      ? body.type
      : undefined;
  const result = await register(detection.value, { scac, type });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }
  return NextResponse.json({
    ok: true,
    status: "tracking_requested",
    providerShipmentId: result.providerShipmentId,
    message: "Tracking is being set up. Milestones will appear as the carrier reports them.",
  });
}
