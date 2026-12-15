import { apiFailure } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authentication is intentionally fail-closed until a real identity provider
 * and verified session adapter are configured.
 */
export function GET(): Response {
  return apiFailure("UNAUTHENTICATED", "Belum ada sesi masuk yang terverifikasi.", {
    status: 401,
  });
}
