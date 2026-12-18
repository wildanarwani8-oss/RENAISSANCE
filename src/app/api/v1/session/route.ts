import { apiFailure, apiSuccess } from "@/shared/api/response";
import { isIdentityRuntimeEnabled } from "@/modules/identity/activation";
import {
  createSupabaseIdentityAdapter,
  clearSessionCookies,
  readSessionTokens,
  refreshSession,
  revokeSession,
  sessionCookies,
  signInWithPassword,
} from "@/modules/identity/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function identityDisabled(): Response {
  return noStore(apiFailure("IDENTITY_DISABLED", "Login dan sesi belum diaktifkan.", { status: 503 }));
}

export async function GET(request: Request): Promise<Response> {
  if (!isIdentityRuntimeEnabled()) return identityDisabled();
  const adapter = createSupabaseIdentityAdapter();
  let principal = await adapter.sessions.verify(request);
  let cookiesToSet: string[] = [];
  if (!principal) {
    const { refreshToken } = readSessionTokens(request);
    if (refreshToken) {
      try {
        const tokens = await refreshSession(refreshToken);
        const refreshedHeaders = new Headers(request.headers);
        refreshedHeaders.set(
          "cookie",
          `${refreshedHeaders.get("cookie") ?? ""}; lyceum_access=${encodeURIComponent(tokens.access_token)}`,
        );
        principal = await adapter.sessions.verify(new Request(request, { headers: refreshedHeaders }));
        if (principal) cookiesToSet = sessionCookies(tokens);
        else cookiesToSet = clearSessionCookies();
      } catch {
        cookiesToSet = clearSessionCookies();
      }
    }
  }
  const response = principal
    ? apiSuccess({ authenticated: true, user: { id: principal.id, email: principal.attributes.email ?? null } })
    : apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
  for (const value of cookiesToSet) response.headers.append("Set-Cookie", value);
  return noStore(response);
}

export async function POST(request: Request): Promise<Response> {
  if (!isIdentityRuntimeEnabled()) return identityDisabled();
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
    const tokens = await signInWithPassword(email, password);
    const response = Response.redirect(new URL("/learn", request.url), 303);
    for (const value of sessionCookies(tokens)) response.headers.append("Set-Cookie", value);
    return noStore(response);
  } catch {
    return noStore(Response.redirect(new URL("/login?error=invalid", request.url), 303));
  }
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isIdentityRuntimeEnabled()) return identityDisabled();
  const { accessToken } = readSessionTokens(request);
  if (accessToken) {
    try { await revokeSession(accessToken); } catch { /* Clear local cookies even if remote revocation is unavailable. */ }
  }
  const response = apiSuccess({ authenticated: false });
  for (const value of clearSessionCookies()) response.headers.append("Set-Cookie", value);
  return noStore(response);
}
