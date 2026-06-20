import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  // Surfaced at first DB use, not at import time, so pure-logic units and the
  // build don't require a database.
  console.warn("DATABASE_URL is not set — database calls will fail until configured.");
}

const sql = neon(connectionString ?? "postgres://invalid");
export const db = drizzle(sql, { schema });
export { schema };
