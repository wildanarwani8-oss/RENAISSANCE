import { apiFailure, apiSuccess } from "@/shared/api/response";
import { getConfiguredIdentityProvider } from "@/modules/identity/provider";
import { clearSessionCookies, readSessionTokens, sessionCookies } from "@/modules/identity/supabase";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
function unavailable(): Response {
  return noStore(apiFailure("SERVICE_UNAVAILABLE", "Penyedia identitas belum dikonfigurasi.", { status: 503 }));
}
export async function GET(request: Request): Promise<Response> {
  const adapter = getConfiguredIdentityProvider();
  if (!adapter) return unavailable();
  let principal = await adapter.sessions.verify(request);
  let cookiesToSet: string[] = [];
  if (!principal) {
    const { refreshToken } = readSessionTokens(request);
    if (refreshToken) {
      try {
        const refreshed = await adapter.authentication.refresh(refreshToken);
        const headers = new Headers(request.headers);
        headers.set("cookie", (headers.get("cookie") ?? "") + "; lyceum_access=" + encodeURIComponent(refreshed.accessToken));
        principal = await adapter.sessions.verify(new Request(request, { headers }));
        if (principal) cookiesToSet = sessionCookies(refreshed);
        else cookiesToSet = clearSessionCookies();
      } catch { cookiesToSet = clearSessionCookies(); }
    }
  }
  const response = principal
    ? apiSuccess({ authenticated: true, user: { id: principal.id, email: principal.attributes.email ?? null } })
    : apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
  for (const value of cookiesToSet) response.headers.append("Set-Cookie", value);
  return noStore(response);
}
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return noStore(apiFailure("FORBIDDEN", "Asal permintaan tidak diizinkan.", { status: 403 }));
  const adapter = getConfiguredIdentityProvider();
  if (!adapter) return unavailable();
  let email = "", password = "";
  try {
    const form = await request.formData();
    email = String(form.get("email") ?? "").trim();
    password = String(form.get("password") ?? "");
  } catch { return noStore(apiFailure("BAD_REQUEST", "Form login tidak valid.", { status: 400 })); }
  if (!email || email.length > 320 || !password || password.length > 1024) return noStore(apiFailure("BAD_REQUEST", "Email atau kata sandi tidak valid.", { status: 400 }));
  try {
    const established = await adapter.authentication.authenticate({ method: "password", email, password });
    const response = Response.redirect(new URL("/learn", request.url), 303);
    for (const value of sessionCookies(established)) response.headers.append("Set-Cookie", value);
    return noStore(response);
  } catch { return noStore(Response.redirect(new URL("/login?error=invalid", request.url), 303)); }
}
export async function DELETE(request: Request): Promise<Response> {
  const adapter = getConfiguredIdentityProvider();
  const { accessToken } = readSessionTokens(request);
  if (adapter && accessToken) {
    try { await adapter.authentication.revoke(accessToken); } catch { /* Clear local cookies even if remote revocation fails. */ }
  }
  const response = apiSuccess({ authenticated: false });
  for (const value of clearSessionCookies()) response.headers.append("Set-Cookie", value);
  return noStore(response);
}
