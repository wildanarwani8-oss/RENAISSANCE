import { randomUUID } from "node:crypto";
import { apiFailure, apiSuccess } from "@/shared/api/response";
import { noStore } from "@/shared/api/no-store";
import { createApplicationSession, readApplicationSession, resolveInternalUserId } from "@/modules/identity/postgres-session-store";
import { createSupabaseIdentityAdapter } from "@/modules/identity/supabase";
import { verifySupabaseAccessToken } from "@/modules/identity/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PasskeyAction = "options" | "verify" | "register-options" | "register-verify";

function failure(code: "BAD_REQUEST" | "UNAUTHENTICATED" | "FORBIDDEN" | "SESSION_UNAVAILABLE", message: string, status: number, requestId: string) {
  return noStore(apiFailure(code, message, { status, requestId }));
}

function authConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_AUTH_NOT_CONFIGURED");
  return { url, key };
}

/** Passkey ceremonies are proxied through the server; provider credentials never enter the Android app. */
export async function POST(request: Request): Promise<Response> {
  const requestId = randomUUID();
  let body: unknown;
  try { body = await request.json(); } catch { return failure("BAD_REQUEST", "Format permintaan tidak valid.", 400, requestId); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return failure("BAD_REQUEST", "Format permintaan tidak valid.", 400, requestId);

  const input = body as Record<string, unknown>;
  const action = input.action as PasskeyAction;
  if (!["options", "verify", "register-options", "register-verify"].includes(action)) return failure("BAD_REQUEST", "Aksi passkey tidak valid.", 400, requestId);

  try {
    const { url, key } = authConfig();
    if (action === "register-options" || action === "register-verify") {
      const credential = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{40,128})$/)?.[1];
      if (!credential) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
      const principal = await createSupabaseIdentityAdapter().sessions.verify(request);
      if (!principal) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
      const session = await readApplicationSession(credential);
      if (!session || session.userId !== principal.id) return failure("UNAUTHENTICATED", "Sesi tidak tersedia atau tidak valid.", 401, requestId);
      const registrationPath = action === "register-options"
        ? "/auth/v1/passkeys/registration/options"
        : "/auth/v1/passkeys/registration/verify";
      const registrationBody = action === "register-options" ? {} : {
        challenge_id: input.challengeId,
        credential: input.credential,
      };
      if (action === "register-verify" &&
          (typeof input.challengeId !== "string" || input.challengeId.length < 8 || input.challengeId.length > 256 ||
           !input.credential || typeof input.credential !== "object" || Array.isArray(input.credential))) {
        return failure("BAD_REQUEST", "Data registrasi passkey tidak valid.", 400, requestId);
      }
      const response = await fetch(url + registrationPath, {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + session.tokens.accessToken, "Content-Type": "application/json" },
        body: JSON.stringify(registrationBody), cache: "no-store",
      });
      const result = await response.json() as Record<string, unknown>;
      if (!response.ok) return failure("SESSION_UNAVAILABLE", "Registrasi passkey tidak berhasil.", 503, requestId);
      if (action === "register-options" &&
          (typeof result.challenge_id !== "string" || !result.options || typeof result.options !== "object")) {
        return failure("SESSION_UNAVAILABLE", "Respons registrasi passkey tidak valid.", 503, requestId);
      }
      return noStore(apiSuccess(action === "register-options"
        ? { challengeId: result.challenge_id, options: result.options, expiresAt: result.expires_at }
        : { registered: true, passkey: result }, { requestId }));
    }

    if (action === "options") {
      const response = await fetch(`${url}/auth/v1/passkeys/authentication/options`, {
        method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({}), cache: "no-store",
      });
      const result = await response.json() as Record<string, unknown>;
      if (!response.ok) {
        const disabled = result.code === "passkey_disabled";
        return failure("SESSION_UNAVAILABLE", disabled ? "Passkey belum diaktifkan pada konfigurasi Auth." : "Layanan passkey sementara tidak tersedia.", disabled ? 503 : 503, requestId);
      }
      if (typeof result.challenge_id !== "string" || !result.options || typeof result.options !== "object") {
        return failure("SESSION_UNAVAILABLE", "Respons passkey tidak valid.", 503, requestId);
      }
      return noStore(apiSuccess({ challengeId: result.challenge_id, options: result.options, expiresAt: result.expires_at }, { requestId }));
    }

    const challengeId = input.challengeId;
    const credential = input.credential;
    if (typeof challengeId !== "string" || challengeId.length < 8 || challengeId.length > 256 ||
        !credential || typeof credential !== "object" || Array.isArray(credential)) {
      return failure("BAD_REQUEST", "Data verifikasi passkey tidak valid.", 400, requestId);
    }

    const response = await fetch(`${url}/auth/v1/passkeys/authentication/verify`, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ challenge_id: challengeId, credential }), cache: "no-store",
    });
    const result = await response.json() as { access_token?: unknown; refresh_token?: unknown };
    if (!response.ok || typeof result.access_token !== "string" || typeof result.refresh_token !== "string") {
      return failure("UNAUTHENTICATED", "Verifikasi passkey tidak berhasil.", 401, requestId);
    }

    const identity = await verifySupabaseAccessToken(result.access_token);
    if (!identity) return failure("UNAUTHENTICATED", "Identitas passkey tidak dapat diverifikasi.", 401, requestId);
    const userId = await resolveInternalUserId("supabase-auth", identity.subject);
    if (!userId) return failure("FORBIDDEN", "Akun belum memiliki akses aplikasi.", 403, requestId);

    const session = await createApplicationSession({
      userId, providerId: "supabase-auth", providerIssuer: identity.issuer,
      providerSubject: identity.subject, providerSessionId: identity.sessionId,
      tokens: { accessToken: result.access_token, refreshToken: result.refresh_token },
    });
    return noStore(apiSuccess({
      authenticated: true,
      user: { id: userId, email: identity.email ?? null },
      session: { credential: session.credential, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() },
    }, { requestId }));
  } catch {
    return failure("SESSION_UNAVAILABLE", "Layanan autentikasi sementara tidak tersedia.", 503, requestId);
  }
}
