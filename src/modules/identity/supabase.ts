import { createHmac, timingSafeEqual } from "node:crypto";
import type { IdentityProviderAdapter, Principal } from "./contracts";
import { claimApplicationSessionRefresh, completeApplicationSessionRefresh, markApplicationSessionRefreshUncertain, readApplicationSession, revokeApplicationSession, touchApplicationSession } from "./postgres-session-store";
const CSRF_COOKIE = "lyceum_csrf";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HIGH_ASSURANCE_MAX_AGE_SECONDS = 5 * 60;
type SupabaseUser = { id: string; email?: string };
type TokenResponse = { access_token: string; refresh_token: string; expires_in?: number };
type JwtClaims = { iat?: number; exp?: number; iss?: string; aud?: string | string[]; sub?: string; aal?: string; amr?: Array<{ method?: string; timestamp?: number }> };
function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required.");
  return { url, key };
}
function csrfSecret(): string {
  const secret = process.env.AUTH_CSRF_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) throw new Error("AUTH_CSRF_SECRET must contain at least 32 bytes.");
  return secret;
}
function cookies(request: Request): Map<string, string> {
  const result = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    try { result.set(part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())); } catch { /* Ignore malformed cookie values. */ }
  }
  return result;
}
/** Claims are parsed only after Supabase Auth has accepted the same bearer token through /auth/v1/user. This local decode is not signature verification. */
function jwtClaims(token: string): JwtClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as unknown;
    if (!claims || typeof claims !== "object" || Array.isArray(claims)) return null;
    return claims as JwtClaims;
  } catch { return null; }
}
function hasRecentVerifiedMfa(claims: JwtClaims, nowSeconds: number): boolean {
  const latestMethod = Array.isArray(claims.amr) ? claims.amr[0] : undefined;
  if (claims.aal !== "aal2" || latestMethod?.method !== "totp") return false;
  const timestamp = latestMethod.timestamp;
  return typeof timestamp === "number" && Number.isFinite(timestamp) && timestamp > 0 && timestamp <= nowSeconds && nowSeconds - timestamp <= HIGH_ASSURANCE_MAX_AGE_SECONDS;
}
async function getVerifiedUser(accessToken: string): Promise<SupabaseUser | null> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (response.status >= 500 || response.status === 429) throw new Error("SUPABASE_AUTH_UNAVAILABLE");
  if (!response.ok) return null;
  const user = await response.json() as SupabaseUser;
  return typeof user.id === "string" && UUID.test(user.id) ? user : null;
}
export function createSupabaseIdentityAdapter(): IdentityProviderAdapter {
  return {
    providerId: "supabase-auth",
    sessions: {
      async verify(request): Promise<Principal | null> {
        const authorization = request.headers.get("authorization");
        const bearer = authorization?.match(/^Bearer ([A-Za-z0-9_-]{40,128})$/)?.[1];
        const credential = bearer ?? cookies(request).get("lyceum_session");
        if (!credential) return null;
        const session = await readApplicationSession(credential);
        if (!session) return null;
        let currentAccessToken = session.tokens.accessToken;
        let identity = await verifySupabaseAccessToken(currentAccessToken);
        if (!identity && isSupabaseAccessTokenExpired(session.tokens.accessToken)) {
          const claim = await claimApplicationSessionRefresh(credential);
          if (!claim) return null;
          try {
            const refreshed = await refreshSession(claim.tokens.refreshToken);
            const verified = await verifySupabaseAccessToken(refreshed.access_token);
            if (!verified || verified.subject !== claim.providerSubject || verified.issuer !== claim.providerIssuer ||
                (claim.providerSessionId !== null && verified.sessionId !== claim.providerSessionId))
              throw new Error("REFRESH_IDENTITY_BINDING_FAILED");
            if (!await completeApplicationSessionRefresh(credential, claim, { accessToken: refreshed.access_token, refreshToken: refreshed.refresh_token })) return null;
            identity = verified;
            currentAccessToken = refreshed.access_token;
          } catch {
            await markApplicationSessionRefreshUncertain(credential, claim.attemptId);
            return null;
          }
        }
        if (!identity || identity.subject !== session.providerSubject || identity.issuer !== session.providerIssuer ||
            (session.providerSessionId !== null && identity.sessionId !== session.providerSessionId)) {
          await revokeApplicationSession(credential, "provider_identity_mismatch");
          return null;
        }
        if (!await touchApplicationSession(credential)) return null;
        const claims = jwtClaims(currentAccessToken);
        if (!claims) return null;
        const mfaVerified = hasRecentVerifiedMfa(claims, Math.floor(Date.now() / 1000));
        return {
          id: session.userId, roles: [], attributes: identity.email ? { email: identity.email } : {},
          identity: { subject: identity.subject, issuer: identity.issuer, audience: "authenticated",
            issuedAt: claims.iat ?? 0, expiresAt: claims.exp ?? 0,
            assuranceLevel: mfaVerified ? "high" : "standard", mfaVerified },
        };
      },
    },
  };
}
export async function signInWithPassword(email: string, password: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), cache: "no-store" });
  if (!response.ok) throw new Error("AUTHENTICATION_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("INVALID_AUTH_RESPONSE");
  if (!await getVerifiedUser(tokens.access_token)) throw new Error("IDENTITY_VERIFICATION_FAILED");
  return tokens;
}
export async function refreshSession(refreshToken: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: refreshToken }), cache: "no-store" });
  if (!response.ok) throw new Error("SESSION_REFRESH_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token) throw new Error("INVALID_REFRESH_RESPONSE");
  return tokens;
}
export type ProviderRevocationOutcome = "CONFIRMED" | "REJECTED" | "UNAVAILABLE";
export async function revokeSession(accessToken: string): Promise<ProviderRevocationOutcome> {
  try {
    const { url, key } = config();
    const response = await fetch(`${url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
    if (response.ok) return "CONFIRMED";
    if (response.status >= 400 && response.status < 500) return "REJECTED";
    return "UNAVAILABLE";
  } catch { return "UNAVAILABLE"; }
}
const APPLICATION_SESSION_COOKIE = "lyceum_session";
function createApplicationCsrfToken(credential: string): string {
  return createHmac("sha256", csrfSecret()).update("lyceum-session:" + credential, "utf8").digest("base64url");
}
export function readApplicationSessionCredential(request: Request): string | undefined { return cookies(request).get(APPLICATION_SESSION_COOKIE); }
export function applicationSessionCookies(credential: string): string[] {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${APPLICATION_SESSION_COOKIE}=${encodeURIComponent(credential)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`,
    `${CSRF_COOKIE}=${encodeURIComponent(createApplicationCsrfToken(credential))}; SameSite=Strict; Path=/; Max-Age=604800${secure}`,
  ];
}
export function clearApplicationSessionCookies(): string[] {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [`${APPLICATION_SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`, `${CSRF_COOKIE}=; SameSite=Strict; Path=/; Max-Age=0${secure}`];
}
export function isValidApplicationSessionCsrf(request: Request): boolean {
  const credential = readApplicationSessionCredential(request), cookieToken = cookies(request).get(CSRF_COOKIE), headerToken = request.headers.get("x-csrf-token");
  if (!credential || !cookieToken || !headerToken) return false;
  try {
    const expected=Buffer.from(createApplicationCsrfToken(credential),"utf8"), supplied=Buffer.from(headerToken,"utf8"), cookieValue=Buffer.from(cookieToken,"utf8");
    return supplied.length===expected.length && cookieValue.length===expected.length && timingSafeEqual(supplied,expected) && timingSafeEqual(cookieValue,expected);
  } catch { return false; }
}
export async function verifySupabaseAccessToken(accessToken: string): Promise<{subject:string;issuer:string;sessionId:string|null;email?:string}|null> {
  const user=await getVerifiedUser(accessToken), claims=jwtClaims(accessToken);
  if(!user||!claims)return null;
  const now=Math.floor(Date.now()/1000), audienceMatches=Array.isArray(claims.aud)?claims.aud.includes("authenticated"):claims.aud==="authenticated";
  const issuer=`${config().url}/auth/v1`;
  if(!claims.exp||claims.exp<=now||!claims.iat||claims.iat>now||claims.iss!==issuer||!audienceMatches||claims.sub!==user.id)return null;
  const extended=claims as JwtClaims & {session_id?:unknown};
  if(typeof extended.session_id!=="string" || !UUID.test(extended.session_id))return null;
  return {subject:user.id,issuer,sessionId:extended.session_id,...(user.email?{email:user.email}:{})};
}

export function isSupabaseAccessTokenExpired(accessToken: string, skewSeconds = 60): boolean {
  const claims=jwtClaims(accessToken);
  return !claims || typeof claims.exp!=="number" || claims.exp<=Math.floor(Date.now()/1000)+skewSeconds;
}

/** Ask Supabase Auth to send its built-in recovery email. The redirect is supplied by the same-origin API route. */
export async function requestPasswordRecovery(email: string, redirectTo: string): Promise<void> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PASSWORD_RECOVERY_UNAVAILABLE");
}

/** A valid Supabase access token is required before the authenticated user can change their own password. */
export async function updatePasswordWithAccessToken(accessToken: string, password: string): Promise<void> {
  const identity = await verifySupabaseAccessToken(accessToken);
  if (!identity) throw new Error("PASSWORD_RECOVERY_INVALID");
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: key, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PASSWORD_UPDATE_FAILED");
}
