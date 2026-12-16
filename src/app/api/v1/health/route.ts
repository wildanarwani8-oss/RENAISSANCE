import { apiSuccess } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  const identityConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY,
  );

  return apiSuccess({
    service: "lyceum-renaissance",
    status: "ok",
    version: "v1",
    capabilities: {
      application: "available",
      identity: identityConfigured ? "provider_configured" : "foundation_only",
      data: process.env.DATABASE_URL ? "configured_not_connected" : "not_configured",
      ainunCore: "contracts_only",
    },
    timestamp: new Date().toISOString(),
  });
}
