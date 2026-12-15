import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let pool: Pool | undefined;
let database: NodePgDatabase<typeof schema> | undefined;

/**
 * Lazily creates the PostgreSQL pool. Importing this module never connects
 * to a database; DATABASE_URL is required only when a caller asks for it.
 */
export function getDatabase(): NodePgDatabase<typeof schema> {
  if (database) return database;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required before database access.");
  }

  pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "lyceum-renaissance",
  });

  database = drizzle(pool, { schema });
  return database;
}

/** Close the pool during controlled shutdown or integration-test teardown. */
export async function closeDatabase(): Promise<void> {
  if (!pool) return;
  const activePool = pool;
  pool = undefined;
  database = undefined;
  await activePool.end();
}
