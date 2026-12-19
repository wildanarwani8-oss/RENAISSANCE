import type { IdentityProviderAdapter, Principal } from "./contracts";
import { areJwtTimeClaimsWithinClockSkew } from "./security-policy.ts";

const ACCESS_COOKIE = "lyceum_access";
const REFRESH_COOKIE = "lyceum_refresh";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type SupabaseUser = { id: string; email?: string };
export type TokenResponse = { access_token: string; refresh_token: string; expires_in?: number };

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

export function readBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  return match?.[1]?.trim() || null;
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
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (!response.ok) return null;
  const user = await response.json() as SupabaseUser;
  return typeof user.id === "string" && UUID.test(user.id) ? user : null;
}

export interface SupabaseIdentityAdapterOptions {
  /** Trusted server clock in Unix epoch seconds. Inject for deterministic tests. */
  readonly nowEpochSeconds?: () => number;
}

export function createSupabaseIdentityAdapter(
  options: SupabaseIdentityAdapterOptions = {},
): IdentityProviderAdapter {
  const trustedServerTime = options.nowEpochSeconds ?? (() => Math.floor(Date.now() / 1000));
  return {
    providerId: "supabase-auth",
    sessions: {
      async verify(request): Promise<Principal | null> {
        const accessToken = readBearerToken(request) ?? cookies(request).get(ACCESS_COOKIE);
        if (!accessToken) return null;
        const user = await getVerifiedUser(accessToken);
        if (!user) return null;
        const times = jwtClaims(accessToken);
        const { url } = config();
        if (!areJwtTimeClaimsWithinClockSkew(times.iat, times.exp, trustedServerTime()) ||
          times.iss !== `${url}/auth/v1` || times.aud !== "authenticated") return null;
        return {
          id: user.id, roles: [], attributes: user.email ? { email: user.email } : {},
          identity: { subject: user.id, issuer: times.iss, audience: times.aud, issuedAt: times.iat, expiresAt: times.exp, assuranceLevel: "standard", mfaVerified: false },
        };
      },
    },
  };
}

export async function signInWithPassword(email: string, password: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }), cache: "no-store",
  });
  if (!response.ok) throw new Error("AUTHENTICATION_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token || !await getVerifiedUser(tokens.access_token)) throw new Error("IDENTITY_VERIFICATION_FAILED");
  return tokens;
}

export async function refreshSession(refreshToken: string): Promise<TokenResponse> {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }), cache: "no-store",
  });
  if (!response.ok) throw new Error("SESSION_REFRESH_FAILED");
  const tokens = await response.json() as TokenResponse;
  if (!tokens.access_token || !tokens.refresh_token || !await getVerifiedUser(tokens.access_token)) throw new Error("INVALID_REFRESH_RESPONSE");
  return tokens;
}

export async function revokeSession(accessToken: string): Promise<void> {
  const { url, key } = config();
  await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
}

function cookie(name: string, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
export function sessionCookies(tokens: TokenResponse): string[] {
  return [cookie(ACCESS_COOKIE, tokens.access_token, Math.max(60, Math.min(tokens.expires_in ?? 3600, 3600))), cookie(REFRESH_COOKIE, tokens.refresh_token, 60 * 60 * 24 * 30)];
}
export function clearSessionCookies(): string[] { return [cookie(ACCESS_COOKIE, "", 0), cookie(REFRESH_COOKIE, "", 0)]; }
export function readSessionTokens(request: Request): { accessToken?: string; refreshToken?: string } {
  const values = cookies(request); return { accessToken: readBearerToken(request) ?? values.get(ACCESS_COOKIE), refreshToken: values.get(REFRESH_COOKIE) };
}
