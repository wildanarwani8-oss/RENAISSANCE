import { apiSuccess } from "@/shared/api/response";
import { probeDatabaseConnection } from "@/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const identityConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY,
  );
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const databaseConnected = databaseConfigured
    ? await probeDatabaseConnection()
    : false;

  return apiSuccess({
    service: "lyceum-renaissance",
    status: "ok",
    version: "v1",
    capabilities: {
      application: "available",
      identity: identityConfigured ? "provider_configured" : "foundation_only",
      data: !databaseConfigured
        ? "not_configured"
        : databaseConnected
          ? "connected"
          : "configured_unavailable",
      ainunCore: "contracts_only",
    },
    timestamp: new Date().toISOString(),
  });
}
