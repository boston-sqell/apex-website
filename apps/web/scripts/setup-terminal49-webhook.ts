import "dotenv/config";
import { createWebhook } from "../lib/terminal49";

/**
 * One-time: register our webhook endpoint with Terminal49 and print the signing
 * secret. Run AFTER the app is deployed (Terminal49 must reach a public HTTPS
 * URL).
 *
 *   APP_URL=https://your-site.netlify.app pnpm --filter @apex/web t49:webhook:setup
 *
 * Then copy the printed secret into TERMINAL49_WEBHOOK_SECRET (Netlify env +
 * local .env). If Terminal49 rejects an event name, create the webhook in the
 * dashboard instead (app.terminal49.com/developers/webhooks) and copy its
 * secret — the receiver handles whatever events you subscribe to.
 */

const DEFAULT_EVENTS = (
  process.env.T49_WEBHOOK_EVENTS ??
  "tracking_request.succeeded,tracking_request.failed,container.updated"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function main() {
  const appUrl = process.env.APP_URL;
  if (!appUrl) {
    console.error("Set APP_URL (your deployed https origin) before running.");
    process.exit(1);
  }
  const endpoint = `${appUrl.replace(/\/$/, "")}/api/webhooks/terminal49`;
  console.log(`Registering webhook → ${endpoint}`);
  console.log(`Events: ${DEFAULT_EVENTS.join(", ")}`);

  const res = await createWebhook(endpoint, DEFAULT_EVENTS);
  if (!res.ok) {
    console.error("Failed:", res.error);
    process.exit(1);
  }
  console.log(`\n✅ Webhook created: ${res.webhookId}`);
  console.log(`\n🔑 Signing secret (store as TERMINAL49_WEBHOOK_SECRET):\n${res.secret}\n`);
  console.log("Add it to Netlify env vars AND apps/web/.env, then redeploy.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
