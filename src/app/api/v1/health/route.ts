import { apiSuccess } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return apiSuccess({
    service: "lyceum-renaissance",
    status: "ok",
    version: "v1",
    capabilities: {
      application: "available",
      identity: "foundation_only",
      data: "configured_not_connected",
      ainunCore: "contracts_only",
    },
    timestamp: new Date().toISOString(),
  });
}
