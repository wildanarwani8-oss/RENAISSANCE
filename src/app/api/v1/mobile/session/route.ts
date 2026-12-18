import { apiFailure } from "@/shared/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Android identity activation is intentionally hard-disabled until a separate
// CEO authorization covers provider selection, credential lifecycle and rollout.
// Keep this guard before request parsing or provider access: no login, refresh,
// session inspection, token issuance or revocation is available through mobile API.
export const MOBILE_IDENTITY_ACTIVATION_ENABLED = false;

function unavailable(): Response {
  const response = apiFailure(
    "IDENTITY_UNAVAILABLE",
    "Autentikasi mobile belum diaktifkan.",
    { status: 503 },
  );
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function GET(_request: Request): Promise<Response> {
  return unavailable();
}

export async function POST(_request: Request): Promise<Response> {
  return unavailable();
}
