import { apiFailure, apiSuccess } from "@/shared/api/response";
import { noStore } from "@/shared/api/no-store";
import { updatePasswordWithAccessToken } from "@/modules/identity/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function allowedOrigin(value: string | null): string | null {
  const configured = process.env.AUTH_ALLOWED_ORIGINS;
  if (!configured || !value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.origin !== value || parsed.username || parsed.password) return null;
    const allowed = configured.split(",").map((item) => item.trim()).some((item) => {
      try { return new URL(item).origin === item && item === parsed.origin; } catch { return false; }
    });
    return allowed ? parsed.origin : null;
  } catch { return null; }
}

export async function POST(request: Request): Promise<Response> {
  const origin = allowedOrigin(request.headers.get("origin"));
  if (!origin) {
    return noStore(apiFailure("FORBIDDEN", "Asal permintaan tidak diizinkan.", { status: 403 }));
  }
  let accessToken = "";
  let password = "";
  try {
    const body = await request.json() as { accessToken?: unknown; password?: unknown };
    accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return noStore(apiFailure("BAD_REQUEST", "Format permintaan tidak valid.", { status: 400 }));
  }
  if (accessToken.length < 40 || accessToken.length > 8192 || password.length < 12 || password.length > 1024) {
    return noStore(apiFailure("BAD_REQUEST", "Token pemulihan atau password tidak valid.", { status: 400 }));
  }
  try {
    await updatePasswordWithAccessToken(accessToken, password);
    return noStore(apiSuccess({ updated: true }));
  } catch {
    return noStore(apiFailure("UNAUTHENTICATED", "Tautan pemulihan tidak valid atau sudah kedaluwarsa.", { status: 400 }));
  }
}
