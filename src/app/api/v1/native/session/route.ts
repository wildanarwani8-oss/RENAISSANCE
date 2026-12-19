import { randomUUID } from "node:crypto";
import { apiFailure, apiSuccess } from "@/shared/api/response";
import { noStore } from "@/shared/api/no-store";
import { createSupabaseIdentityAdapter, signInWithPassword, verifySupabaseAccessToken, revokeSession } from "@/modules/identity/supabase";
import { createApplicationSession, resolveInternalUserId, readApplicationSession, revokeApplicationSession } from "@/modules/identity/postgres-session-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function bearer(request: Request): string | null {
  return request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{40,128})$/)?.[1] ?? null;
}
function failure(code: "BAD_REQUEST" | "UNAUTHENTICATED" | "FORBIDDEN" | "SESSION_UNAVAILABLE", message: string, status: number, requestId: string) {
  return noStore(apiFailure(code, message, { status, requestId }));
}
export async function POST(request: Request): Promise<Response> {
  const requestId = randomUUID();
  let body: unknown;
  try { body = await request.json(); } catch { return failure("BAD_REQUEST", "Format permintaan tidak valid.", 400, requestId); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return failure("BAD_REQUEST", "Format permintaan tidak valid.", 400, requestId);
  const { email, password } = body as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || email.length > 320 || !password || password.length > 1024)
    return failure("BAD_REQUEST", "Email atau kata sandi tidak valid.", 400, requestId);
  try {
    const tokens = await signInWithPassword(email.trim(), password);
    const identity = await verifySupabaseAccessToken(tokens.access_token);
    if (!identity) return failure("UNAUTHENTICATED", "Autentikasi tidak berhasil.", 401, requestId);
    const userId = await resolveInternalUserId("supabase-auth", identity.subject);
    if (!userId) return failure("FORBIDDEN", "Akun belum memiliki akses aplikasi.", 403, requestId);
    const session = await createApplicationSession({
      userId, providerId: "supabase-auth", providerIssuer: identity.issuer,
      providerSubject: identity.subject, providerSessionId: identity.sessionId,
      tokens: { accessToken: tokens.access_token, refreshToken: tokens.refresh_token },
    });
    return noStore(apiSuccess({
      authenticated: true, user: { id: userId, email: identity.email ?? null },
      session: { credential: session.credential, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() },
    }, { requestId }));
  } catch {
    return failure("SESSION_UNAVAILABLE", "Layanan autentikasi sementara tidak tersedia.", 503, requestId);
  }
}
export async function GET(request: Request): Promise<Response> {
  const requestId = randomUUID();
  if (!bearer(request)) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
  try {
    const principal = await createSupabaseIdentityAdapter().sessions.verify(request);
    if (!principal) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
    return noStore(apiSuccess({ authenticated: true, user: { id: principal.id,
      email: typeof principal.attributes.email === "string" ? principal.attributes.email : null } }, { requestId }));
  } catch {
    return failure("SESSION_UNAVAILABLE", "Layanan sesi sementara tidak tersedia.", 503, requestId);
  }
}
export async function DELETE(request: Request): Promise<Response> {
  const requestId = randomUUID();
  const credential = bearer(request);
  if (!credential) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
  try {
    const session = await readApplicationSession(credential);
    if (!session) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
    const revoked = await revokeApplicationSession(credential, "native_user_logout");
    if (!revoked) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
    const providerRevocation = await revokeSession(session.tokens.accessToken);
    return noStore(apiSuccess({ authenticated: false, localRevocation: true, providerRevocation }, { requestId }));
  } catch {
    return failure("SESSION_UNAVAILABLE", "Layanan sesi sementara tidak tersedia.", 503, requestId);
  }
}
