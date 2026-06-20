import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  // Surfaced at first DB use, not at import time, so pure-logic units and the
  // build don't require a database.
  console.warn("DATABASE_URL is not set — database calls will fail until configured.");
}

// Format-valid placeholder so neon() doesn't throw at import/build time when
// DATABASE_URL is unset. It never connects until an actual query runs (which is
// always wrapped in try/catch at the route layer), so build + pure-logic units
// stay database-free.
const sql = neon(connectionString ?? "postgresql://user:password@localhost/db");
export const db = drizzle(sql, { schema });
export { schema };
