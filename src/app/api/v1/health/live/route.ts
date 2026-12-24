import { apiSuccess } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return apiSuccess({
    service: "lyceum-renaissance",
    status: "live",
    version: "v1",
    timestamp: new Date().toISOString(),
  });
}
