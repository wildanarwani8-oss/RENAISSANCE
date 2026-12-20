import { apiFailure, apiSuccess } from "@/shared/api/response";
import { noStore } from "@/shared/api/no-store";
import { requestPasswordRecovery } from "@/modules/identity/supabase";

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
  let email = "";
  try {
    const body = await request.json() as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim() : "";
  } catch {
    return noStore(apiFailure("BAD_REQUEST", "Format permintaan tidak valid.", { status: 400 }));
  }
  if (!email || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return noStore(apiFailure("BAD_REQUEST", "Alamat email tidak valid.", { status: 400 }));
  }
  try {
    const redirectTo = new URL("/reset-password", origin).toString();
    await requestPasswordRecovery(email, redirectTo);
    return noStore(apiSuccess({ requested: true, message: "Jika email terdaftar, tautan pemulihan akan dikirim." }));
  } catch {
    return noStore(apiFailure("INTERNAL_ERROR", "Layanan pemulihan password sementara tidak tersedia.", { status: 503 }));
  }
}
