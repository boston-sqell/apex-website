import "dotenv/config"; // load apps/web/.env so DATABASE_URL is available to the CLI
import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit config for the tracking event store.
 *   pnpm --filter @apex/web db:generate   → create SQL migrations from schema
 *   pnpm --filter @apex/web db:migrate     → apply them to Supabase
 * Needs DATABASE_URL in apps/web/.env.
 */
export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
