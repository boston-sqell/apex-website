/**
 * Thin Terminal49 REST client (server-only).
 *
 * Docs: https://terminal49.com/docs/api-docs
 *   Auth:   Authorization: Token <API_KEY>
 *   Create: POST /v2/tracking_requests   (JSON:API body)
 *   Webhook subscription: POST /v2/webhooks
 *
 * The key lives in env (TERMINAL49_API_KEY), never in code. Rotating it is a
 * single env-var change.
 */

const BASE_URL = process.env.TERMINAL49_BASE_URL ?? "https://api.terminal49.com";

/** Map our internal ref classification to Terminal49's request_type. */
export type T49RequestType = "container" | "bill_of_lading" | "booking_number";

export function toT49RequestType(kind: "container" | "bl" | "booking"): T49RequestType {
  if (kind === "container") return "container";
  if (kind === "booking") return "booking_number";
  return "bill_of_lading";
}

function apiKey(): string {
  const k = process.env.TERMINAL49_API_KEY;
  if (!k) throw new Error("TERMINAL49_API_KEY is not set.");
  return k;
}

function headers(): Record<string, string> {
  return {
    Authorization: `Token ${apiKey()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export interface CreateTrackingRequestInput {
  requestNumber: string;
  requestType: T49RequestType;
  /** 4-char SCAC. Omit to let Terminal49 auto-detect the carrier. */
  scac?: string;
  refNumbers?: string[];
}

export interface CreateTrackingRequestResult {
  ok: boolean;
  /** Terminal49 tracking_request id — stored as provider_shipment_id. */
  trackingRequestId?: string;
  status?: string;
  error?: string;
}

/** POST /v2/tracking_requests — asks Terminal49 to start tracking a reference. */
export async function createTrackingRequest(
  input: CreateTrackingRequestInput,
): Promise<CreateTrackingRequestResult> {
  const attributes: Record<string, unknown> = {
    request_type: input.requestType,
    request_number: input.requestNumber,
  };
  if (input.scac) attributes.scac = input.scac;
  else attributes.auto_detect_vocc_scac = true;
  if (input.refNumbers?.length) attributes.ref_numbers = input.refNumbers;

  const res = await fetch(`${BASE_URL}/v2/tracking_requests`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ data: { type: "tracking_request", attributes } }),
  });

  const json = (await res.json().catch(() => null)) as
    | { data?: { id?: string; attributes?: { status?: string } }; errors?: unknown }
    | null;

  if (!res.ok) {
    return {
      ok: false,
      status: String(res.status),
      error: json?.errors ? JSON.stringify(json.errors) : `HTTP ${res.status}`,
    };
  }
  return {
    ok: true,
    trackingRequestId: json?.data?.id,
    status: json?.data?.attributes?.status,
  };
}

export interface CreateWebhookResult {
  ok: boolean;
  webhookId?: string;
  /** HMAC signing secret — store as TERMINAL49_WEBHOOK_SECRET. */
  secret?: string;
  error?: string;
}

/** POST /v2/webhooks — register our receiver URL + event subscriptions. */
export async function createWebhook(
  url: string,
  events: string[],
): Promise<CreateWebhookResult> {
  const res = await fetch(`${BASE_URL}/v2/webhooks`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      data: { type: "webhook", attributes: { url, active: true, events } },
    }),
  });
  const json = (await res.json().catch(() => null)) as
    | { data?: { id?: string; attributes?: { secret?: string } }; errors?: unknown }
    | null;
  if (!res.ok) {
    return { ok: false, error: json?.errors ? JSON.stringify(json.errors) : `HTTP ${res.status}` };
  }
  return { ok: true, webhookId: json?.data?.id, secret: json?.data?.attributes?.secret };
}
