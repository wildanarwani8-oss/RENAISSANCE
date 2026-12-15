import { apiFailure, apiSuccess } from "@/shared/api/response";
import { createSupabaseIdentityAdapter, clearSessionCookies, readSessionTokens, refreshSession, revokeSession, sessionCookies, signInWithPassword } from "@/modules/identity/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function GET(request: Request): Promise<Response> {
  const adapter = createSupabaseIdentityAdapter();
  let principal = await adapter.sessions.verify(request);
  const headers = new Headers();
  if (!principal) {
    const { refreshToken } = readSessionTokens(request);
    if (refreshToken) {
      try {
        const tokens = await refreshSession(refreshToken);
        const refreshedRequest = new Request(request, {
          headers: new Headers([...request.headers, ["cookie", `lyceum_access=${encodeURIComponent(tokens.access_token)}`]]),
        });
        principal = await adapter.sessions.verify(refreshedRequest);
        if (principal) for (const value of sessionCookies(tokens)) headers.append("Set-Cookie", value);
      } catch {
        for (const value of clearSessionCookies()) headers.append("Set-Cookie", value);
      }
    }
  }
  const response = principal
    ? apiSuccess({ authenticated: true, user: { id: principal.id, email: principal.attributes.email ?? null } })
    : apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
  headers.forEach((value, key) => response.headers.set(key, value));
  return noStore(response);
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return noStore(apiFailure("FORBIDDEN", "Asal permintaan tidak diizinkan.", { status: 403 }));
  }
  let email = "";
  let password = "";
  try {
    const form = await request.formData();
    email = String(form.get("email") ?? "").trim();
    password = String(form.get("password") ?? "");
  } catch {
    return noStore(apiFailure("BAD_REQUEST", "Form login tidak valid.", { status: 400 }));
  }
  if (!email || email.length > 320 || !password || password.length > 1024) {
    return noStore(apiFailure("BAD_REQUEST", "Email atau kata sandi tidak valid.", { status: 400 }));
  }
  try {
    const { tokens } = await signInWithPassword(email, password);
    const response = Response.redirect(new URL("/learn", request.url), 303);
    for (const value of sessionCookies(tokens)) response.headers.append("Set-Cookie", value);
    return noStore(response);
  } catch {
    return noStore(Response.redirect(new URL("/login?error=invalid", request.url), 303));
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const { accessToken } = readSessionTokens(request);
  if (accessToken) {
    try { await revokeSession(accessToken); } catch { /* Cookies are cleared even if remote revocation is unavailable. */ }
  }
  const response = apiSuccess({ authenticated: false });
  for (const value of clearSessionCookies()) response.headers.append("Set-Cookie", value);
  return noStore(response);
}
