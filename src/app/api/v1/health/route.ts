import { apiSuccess } from "@/shared/api/response";
import { probeDatabase } from "@/shared/api/health-probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const identityConfigured = Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY,
  );

  let data = "not_configured";
  let status = "ok";

  if (process.env.DATABASE_URL) {
    const databaseReady = await probeDatabase();
    if (databaseReady) {
      data = "connected";
    } else {
      data = "unavailable";
      status = "degraded";
    }
  }

  return apiSuccess({
    service: "lyceum-renaissance",
    status,
    version: "v1",
    capabilities: {
      application: "available",
      identity: identityConfigured
        ? "provider_configured"
        : "foundation_only",
      data,
      ainunCore: "contracts_only",
    },
    timestamp: new Date().toISOString(),
  });
}
