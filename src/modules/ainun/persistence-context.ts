import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { assertAinunActor, type AuthenticatedAinunActor } from "./actor-resolver";

export type { AuthenticatedAinunActor } from "./actor-resolver";

export type AinunTransaction = Parameters<
  Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]
>[0];

/**
 * Runs an AINUN persistence operation under transaction-local user context.
 * Organization ownership is checked by PostgreSQL RLS membership policies.
 * Platform-admin access is deliberately not enabled here.
 */
export async function withAinunUserContext<T>(
  actor: AuthenticatedAinunActor,
  action: (tx: AinunTransaction) => Promise<T>,
): Promise<T> {
  assertAinunActor(actor);

  if (
    !actor ||
    typeof actor.userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actor.userId)
  ) {
    throw new Error("AINUN_AUTHENTICATED_USER_REQUIRED");
  }

  return getDatabase().transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.user_id', ${actor.userId}, true)`,
    );

    return action(tx);
  });
}
