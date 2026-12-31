import type { EstablishedSession, IdentityProviderAdapter, Principal, SessionTokens } from "./contracts";
const ACCESS_COOKIE = "lyceum_access";
const REFRESH_COOKIE = "lyceum_refresh";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type SupabaseUser = { id: string; email?: string };
type TokenResponse = { access_token: string; refresh_token: string; expires_in?: number };
function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required.");
  return { url, key };
}
function cookies(request: Request): Map<string, string> {
  const result = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    try { result.set(part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())); } catch { /* Ignore malformed cookies. */ }
  }
  return result;
}
function jwtClaims(token: string): { iat: number; exp: number; iss: string; aud: string } {
  try {
    const payload = token.split(".")[1];
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { iat?: number; exp?: number; iss?: string; aud?: string };
    return { iat: Number(claims.iat ?? 0), exp: Number(claims.exp ?? 0), iss: String(claims.iss ?? ""), aud: String(claims.aud ?? "") };
  } catch { return { iat: 0, exp: 0, iss: "", aud: "" }; }
}
async function getVerifiedUser(accessToken: string): Promise<SupabaseUser | null> {
  const { url, key } = config();
  const response = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + accessToken }, cache: "no-store" });
  if (!response.ok) return null;
  const user = await response.json() as SupabaseUser;
  return typeof user.id === "string" && UUID.test(user.id) ? user : null;
}
function principalFrom(user: SupabaseUser, accessToken: string): Principal | null {
  const times = jwtClaims(accessToken);
  const { url } = config();
  if (!times.exp || times.exp <= Math.floor(Date.now() / 1000) || times.iss !== url + "/auth/v1" || times.aud !== "authenticated") return null;
  return { id: user.id, roles: [], attributes: user.email ? { email: user.email } : {}, identity: {
    subject: user.id, issuer: times.iss, audience: times.aud, issuedAt: times.iat, expiresAt: times.exp, assuranceLevel: "standard", mfaVerified: false,
  } };
}
function normalizeTokens(tokens: TokenResponse): SessionTokens {
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("INVALID_AUTH_RESPONSE");
  return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresIn: Math.max(60, Math.min(tokens.expires_in ?? 3600, 3600)) };
}
async function establishSession(tokens: TokenResponse): Promise<EstablishedSession> {
  const normalized = normalizeTokens(tokens);
  const user = await getVerifiedUser(normalized.accessToken);
  if (!user) throw new Error("IDENTITY_VERIFICATION_FAILED");
  const principal = principalFrom(user, normalized.accessToken);
  if (!principal) throw new Error("INVALID_IDENTITY_TOKEN");
  return { ...normalized, principal };
}
export function createSupabaseIdentityAdapter(): IdentityProviderAdapter {
  return {
    providerId: "supabase-auth-compat",
    sessions: { async verify(request): Promise<Principal | null> {
      const accessToken = cookies(request).get(ACCESS_COOKIE);
      if (!accessToken) return null;
      const user = await getVerifiedUser(accessToken);
      return user ? principalFrom(user, accessToken) : null;
    } },
    authentication: {
      async authenticate(credentials) {
        if (credentials.method !== "password") throw new Error("UNSUPPORTED_AUTHENTICATION_METHOD");
        const { url, key } = config();
        const response = await fetch(url + "/auth/v1/token?grant_type=password", {
          method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
          body: JSON.stringify({ email: credentials.email, password: credentials.password }), cache: "no-store",
        });
        if (!response.ok) throw new Error("AUTHENTICATION_FAILED");
        return establishSession(await response.json() as TokenResponse);
      },
      async refresh(refreshToken) { return establishSession(await refreshSession(refreshToken)); },
      async revoke(accessToken) { await revokeSession(accessToken); },
    },
  };
}
/* Compatibility exports retained for existing callers during migration. */
export async function signInWithPassword(email: string, password: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(url + "/auth/v1/token?grant_type=password", {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }), cache: "no-store",
  });
  if (!response.ok) throw new Error("AUTHENTICATION_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("INVALID_AUTH_RESPONSE");
  if (!await getVerifiedUser(tokens.access_token)) throw new Error("IDENTITY_VERIFICATION_FAILED");
  return tokens;
}
export async function refreshSession(refreshToken: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(url + "/auth/v1/token?grant_type=refresh_token", {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }), cache: "no-store",
  });
  if (!response.ok) throw new Error("SESSION_REFRESH_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("INVALID_REFRESH_RESPONSE");
  return tokens;
}
export async function revokeSession(accessToken: string): Promise<void> {
  const { url, key } = config();
  await fetch(url + "/auth/v1/logout", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + accessToken }, cache: "no-store" });
}
function cookie(name: string, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return name + "=" + encodeURIComponent(value) + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + maxAge + secure;
}
export function sessionCookies(tokens: SessionTokens | TokenResponse): string[] {
  const access = "accessToken" in tokens ? tokens.accessToken : tokens.access_token;
  const refresh = "refreshToken" in tokens ? tokens.refreshToken : tokens.refresh_token;
  const expires = "expiresIn" in tokens ? tokens.expiresIn : tokens.expires_in ?? 3600;
  return [cookie(ACCESS_COOKIE, access, Math.max(60, Math.min(expires, 3600))), cookie(REFRESH_COOKIE, refresh, 2592000)];
}
export function clearSessionCookies(): string[] { return [cookie(ACCESS_COOKIE, "", 0), cookie(REFRESH_COOKIE, "", 0)]; }
export function readSessionTokens(request: Request): { accessToken?: string; refreshToken?: string } {
  const values = cookies(request);
  return { accessToken: values.get(ACCESS_COOKIE), refreshToken: values.get(REFRESH_COOKIE) };
}
