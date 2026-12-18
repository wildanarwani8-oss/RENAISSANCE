import { apiFailure, apiSuccess } from "@/shared/api/response";
import { createSupabaseIdentityAdapter, readBearerToken, refreshSession, revokeSession, signInWithPassword } from "@/modules/identity/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const principal = await createSupabaseIdentityAdapter().sessions.verify(request);
    if (!principal) return noStore(apiFailure("UNAUTHENTICATED", "Sesi tidak valid atau telah berakhir.", { status: 401 }));
    return noStore(apiSuccess({
      authenticated: true,
      principal: { id: principal.id, identity: principal.identity },
      user: { id: principal.id, email: principal.attributes.email ?? null },
    }));
  } catch {
    return noStore(apiFailure("INTERNAL_ERROR", "Layanan identitas belum tersedia.", { status: 503 }));
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: { action?: string; email?: string; password?: string; refreshToken?: string };
  try { body = await request.json() as typeof body; }
  catch { return noStore(apiFailure("BAD_REQUEST", "Format permintaan tidak valid.", { status: 400 })); }

  if (body.action === "sign_in") {
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || email.length > 320 || !password || password.length > 1024) {
      return noStore(apiFailure("BAD_REQUEST", "Email atau kata sandi tidak valid.", { status: 400 }));
    }
    try {
      const tokens = await signInWithPassword(email, password);
      const requestWithToken = new Request(request, { headers: new Headers(request.headers) });
      const headers = new Headers(requestWithToken.headers);
      headers.set("authorization", `Bearer ${tokens.access_token}`);
      const principal = await createSupabaseIdentityAdapter().sessions.verify(new Request(request.url, { headers }));
      if (!principal) throw new Error("IDENTITY_VERIFICATION_FAILED");
      return noStore(apiSuccess({ ...tokens, user: { id: principal.id, email: principal.attributes.email ?? null }, principal: { id: principal.id, identity: principal.identity } }));
    } catch {
      return noStore(apiFailure("UNAUTHENTICATED", "Email atau kata sandi salah, atau layanan identitas tidak tersedia.", { status: 401 }));
    }
  }

  if (body.action === "refresh") {
    const refreshToken = typeof body.refreshToken === "string" ? body.refreshToken : "";
    if (!refreshToken || refreshToken.length > 4096) return noStore(apiFailure("BAD_REQUEST", "Refresh token tidak valid.", { status: 400 }));
    try {
      const tokens = await refreshSession(refreshToken);
      const headers = new Headers(request.headers);
      headers.set("authorization", `Bearer ${tokens.access_token}`);
      const principal = await createSupabaseIdentityAdapter().sessions.verify(new Request(request.url, { headers }));
      if (!principal) throw new Error("REFRESH_IDENTITY_INVALID");
      return noStore(apiSuccess({
        ...tokens,
        user: { id: principal.id, email: principal.attributes.email ?? null },
        principal: { id: principal.id, identity: principal.identity },
      }));
    } catch {
      return noStore(apiFailure("UNAUTHENTICATED", "Sesi berakhir. Silakan masuk kembali.", { status: 401 }));
    }
  }

  if (body.action === "sign_out") {
    const accessToken = readBearerToken(request);
    if (accessToken) {
      try { await revokeSession(accessToken); } catch { /* Local token deletion remains mandatory on device. */ }
    }
    return noStore(apiSuccess({ authenticated: false }));
  }
  return noStore(apiFailure("BAD_REQUEST", "Aksi autentikasi tidak dikenal.", { status: 400 }));
}
