import { apiSuccess } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  const identityConfigured = Boolean(
    process.env.AUTH_ISSUER_URL && process.env.AUTH_CLIENT_ID,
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
