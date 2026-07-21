/**
 * Postgres (Supabase) client for the tracking event store.
 *
 * Lazily initialised so importing this module never crashes when the app runs
 * on the mock provider (no DATABASE_URL needed). `prepare: false` keeps us
 * compatible with Supabase's transaction pooler (Supavisor), which does not
 * support prepared statements — the right posture for serverless.
 */

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let _db: ReturnType<typeof drizzle> | null = null;

export function getDb() {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Supabase connection string to apps/web/.env " +
        "before selecting TRACKING_PROVIDER=postgres.",
    );
  }
  const client = postgres(url, { prepare: false });
  _db = drizzle(client, { schema });
  return _db;
}

export { schema };
