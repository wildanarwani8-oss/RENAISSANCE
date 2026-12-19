import { apiFailure, apiSuccess } from "@/shared/api/response";
import {
  createSupabaseIdentityAdapter,
  clearSessionCookies,
  readSessionTokens,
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

function isAllowedBrowserOrigin(originHeader: string | null): boolean {
  const configured = process.env.AUTH_ALLOWED_ORIGINS;
  if (!configured || !originHeader) return false;
  let requestOrigin: string;
  try {
    const parsed = new URL(originHeader);
    if (parsed.origin !== originHeader || parsed.username || parsed.password) return false;
    requestOrigin = parsed.origin;
  } catch {
    return false;
  }
  const allowed = configured.split(",").map((value) => value.trim()).filter(Boolean);
  if (allowed.length === 0) return false;
  return allowed.some((value) => {
    try {
      const parsed = new URL(value);
      return parsed.origin === value && !parsed.username && !parsed.password && parsed.origin === requestOrigin;
    } catch {
      return false;
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  const principal = await createSupabaseIdentityAdapter().sessions.verify(request);
  const response = principal
    ? apiSuccess({ authenticated: true, user: { id: principal.id, email: principal.attributes.email ?? null } })
    : apiFailure("UNAUTHENTICATED", "Sesi masuk belum tersedia atau tidak valid.", { status: 401 });
  return noStore(response);
}

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedBrowserOrigin(request.headers.get("origin"))) {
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
  if (!isAllowedBrowserOrigin(request.headers.get("origin"))) {
    return noStore(apiFailure("FORBIDDEN", "Asal permintaan tidak diizinkan.", { status: 403 }));
  }
  const { accessToken } = readSessionTokens(request);
  const providerRevocation = accessToken
    ? await revokeSession(accessToken)
    : "NOT_ATTEMPTED";
  const response = apiSuccess({ authenticated: false, providerRevocation });
  for (const value of clearSessionCookies()) response.headers.append("Set-Cookie", value);
  return noStore(response);
}
