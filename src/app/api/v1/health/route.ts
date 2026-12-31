import { apiSuccess } from "@/shared/api/response";
import { getConfiguredIdentityProvider } from "@/modules/identity/provider";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(): Response {
  const identityProvider = getConfiguredIdentityProvider();
  return apiSuccess({
    service: "lyceum-renaissance", status: "ok", version: "v1",
    capabilities: {
      application: "available",
      identity: identityProvider ? "provider_configured" : "foundation_only",
      identityProvider: identityProvider?.providerId ?? null,
      data: process.env.DATABASE_URL ? "configured_not_connected" : "not_configured",
      ainunCore: "contracts_only",
    },
    timestamp: new Date().toISOString(),
  });
}
