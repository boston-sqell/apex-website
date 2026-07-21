import { NextResponse } from "next/server";
import { detectType } from "@apex/iso6346";
import { lookup } from "@/lib/tracking";

/**
 * GET /api/track/:ref
 * Server-authoritative endpoint. ISO 6346 check-digit validation runs BEFORE
 * any (mock) provider lookup — mirroring the "validate before any paid API
 * call" rule. Errors are intentionally generic (no reference enumeration).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ ref: string }> },
) {
  const { ref } = await params;
  const detection = detectType(ref);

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
        error:
          "That container number fails ISO 6346 check-digit validation. Please re-check the 11 characters.",
      },
      { status: 422 },
    );
  }

  const shipment = await lookup(detection.value);
  if (!shipment) {
    // Generic message — never reveal whether a reference exists.
    return NextResponse.json(
      {
        ok: false,
        code: "not_found",
        error:
          "We couldn't find status for that reference yet. It may be a house B/L, the wrong carrier, or the carrier's history may have expired.",
      },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true, shipment });
}
