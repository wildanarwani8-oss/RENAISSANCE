import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { lookup, resolve4, resolve6 } from "node:dns/promises";
import { parse as parseConnectionString } from "pg-connection-string";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { noStore } from "@/shared/api/no-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const SQLSTATE_CLASSES = new Set([
  "00", "01", "02", "03", "08", "09", "0A", "0B", "0F", "0L", "0P", "0Z",
  "20", "21", "22", "23", "24", "25", "26", "27", "28", "2B", "2D", "2F",
  "34", "38", "39", "3B", "3D", "3F", "40", "42", "44", "53", "54", "55",
  "57", "58", "72", "F0", "HV", "P0", "XX",
]);
const SAFE_DRIVER_CODES = new Set([
  "EBUSY", "EAI_AGAIN", "EADDRINFO", "ECONNREFUSED", "ECONNRESET",
  "ETIMEDOUT", "ENOTFOUND", "EHOSTUNREACH", "ENETUNREACH", "EPIPE",
  "57P01", "57P02", "57P03",
]);
const SAFE_SYSCALLS = new Set(["getaddrinfo", "connect", "read", "write", "socket"]);

const DIAGNOSTIC_BRANCH = "feature/cp02-r1-safe-remediation";

function isAuthorized(request: Request): boolean {
  const expected = process.env.CP02_PREVIEW_DIAGNOSTIC_TOKEN;
  const authorization = request.headers.get("authorization");
  if (!expected || !authorization?.startsWith("Bearer ")) return false;
  const supplied = authorization.slice("Bearer ".length);
  if (!supplied || supplied.length > 512) return false;
  const expectedDigest = createHash("sha256").update(expected).digest();
  const suppliedDigest = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

function isProtectedPreviewBranch(): boolean {
  return process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_GIT_COMMIT_REF === DIAGNOSTIC_BRANCH;
}

function safeErrorDetails(error: unknown): {
  databaseCode: string;
  syscall: string | null;
  errno: number | null;
} {
  if (!error || typeof error !== "object") {
    return { databaseCode: "UNCLASSIFIED", syscall: null, errno: null };
  }
  let current: unknown = error;
  let code = "";
  let syscall: string | null = null;
  let errno: number | null = null;
  const visited = new Set<object>();
  for (let depth = 0; depth < 6 && current && typeof current === "object"; depth += 1) {
    if (visited.has(current)) break;
    visited.add(current);
    const value = current as { code?: unknown; syscall?: unknown; errno?: unknown; cause?: unknown };
    if (!code && typeof value.code === "string") code = value.code;
    if (!syscall && typeof value.syscall === "string" && SAFE_SYSCALLS.has(value.syscall)) {
      syscall = value.syscall;
    }
    if (errno === null && typeof value.errno === "number" && Number.isInteger(value.errno)
      && value.errno >= -10000 && value.errno <= 0) errno = value.errno;
    current = value.cause;
  }
  const databaseCode = /^[0-9A-Z]{5}$/.test(code) && SQLSTATE_CLASSES.has(code.slice(0, 2))
    ? code
    : SAFE_DRIVER_CODES.has(code) ? code : "UNCLASSIFIED";
  return { databaseCode, syscall, errno };
}

function configuredDatabaseProjectMatches(): boolean | null {
  const connectionString = process.env.DATABASE_URL;
  const supabaseUrl = process.env.SUPABASE_URL;
  if (!connectionString || !supabaseUrl) return null;
  try {
    const parsed = parseConnectionString(connectionString);
    const configuredHost = new URL(supabaseUrl).hostname;
    const expected = configuredHost.match(/^([a-z0-9]{20})\.supabase\.co$/i)?.[1]?.toLowerCase();
    const actualHost = (parsed.host ?? "").match(/^([a-z0-9]{20})\.supabase\.co$/i)?.[1]?.toLowerCase();
    const actualUser = (parsed.user ?? "").match(/(?:^|\.)([a-z0-9]{20})$/i)?.[1]?.toLowerCase();
    const actual = actualHost ?? actualUser;
    return expected && actual ? expected === actual : null;
  } catch {
    return null;
  }
}

function json(body: Record<string, unknown>, status = 200): Response {
  return noStore(new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  }));
}

async function dnsProbe(): Promise<Record<string, unknown>> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return { configured: false };
  let hostname: string;
  try {
    const parsed = parseConnectionString(connectionString);
    hostname = parsed.host ?? "";
    if (!hostname) return { configured: true, urlFormat: "invalid" };
  } catch {
    return { configured: true, urlFormat: "invalid" };
  }
  const hostType = hostname.endsWith(".pooler.supabase.com") ? "supabase_pooler"
    : hostname.endsWith(".supabase.co") ? "supabase_direct_or_api"
    : "other";
  const summarize = async (operation: Promise<unknown>) => {
    try { await operation; return "ok"; }
    catch (error) {
      const details = safeErrorDetails(error);
      return details.databaseCode === "UNCLASSIFIED" ? "error" : details.databaseCode;
    }
  };
  const [osLookup, dnsResolve4, dnsResolve6] = await Promise.all([
    summarize(lookup(hostname)),
    summarize(resolve4(hostname)),
    summarize(resolve6(hostname)),
  ]);
  return { configured: true, hostType, osLookup, dnsResolve4, dnsResolve6 };
}

async function runReadOnlyProbe(): Promise<Response> {
  const requestId = randomUUID();
  const startedAt = performance.now();
  const dns = await dnsProbe();
  try {
    const result = await getDatabase().execute(sql`
      SELECT
        current_database()::text AS database_name,
        current_user::text AS connected_role,
        session_user::text AS session_role,
        current_setting('server_version') AS server_version,
        COALESCE((SELECT rol.rolsuper FROM pg_catalog.pg_roles AS rol WHERE rol.rolname = current_user), false) AS is_superuser,
        COALESCE((SELECT rol.rolbypassrls FROM pg_catalog.pg_roles AS rol WHERE rol.rolname = current_user), false) AS bypasses_rls,
        COALESCE((SELECT rol.rolinherit FROM pg_catalog.pg_roles AS rol WHERE rol.rolname = current_user), false) AS inherits_role_privileges,
        CASE
          WHEN EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'renaissance_runtime')
          THEN pg_has_role(current_user, 'renaissance_runtime', 'MEMBER')
          ELSE false
        END AS is_runtime_member,
        has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_database_objects,
        has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public_objects,
        CASE WHEN to_regclass('public.users') IS NOT NULL
          THEN has_table_privilege(current_user, to_regclass('public.users'), 'SELECT')
          ELSE false END AS can_select_users,
        CASE WHEN to_regclass('public.identity_sessions') IS NOT NULL
          THEN has_table_privilege(current_user, to_regclass('public.identity_sessions'), 'SELECT')
          ELSE false END AS can_select_identity_sessions,
        CASE WHEN to_regclass('public.identity_sessions') IS NOT NULL
          THEN has_table_privilege(current_user, to_regclass('public.identity_sessions'), 'INSERT')
          ELSE false END AS can_insert_identity_sessions,
        CASE WHEN to_regclass('public.identity_sessions') IS NOT NULL
          THEN has_table_privilege(current_user, to_regclass('public.identity_sessions'), 'UPDATE')
          ELSE false END AS can_update_identity_sessions,
        CASE WHEN to_regclass('public.organizations') IS NOT NULL
          THEN has_table_privilege(current_user, to_regclass('public.organizations'), 'SELECT')
          ELSE false END AS can_select_organizations
    `);
    const row = result.rows[0] as Record<string, unknown> | undefined;
    if (!row) throw new Error("Database identity query returned no row.");

    const databaseProjectMatchesConfiguredSupabase = configuredDatabaseProjectMatches();
    const roleIsExpected = row.connected_role === "renaissance_preview_login";
    const privilegeChecks = {
      isRuntimeMember: row.is_runtime_member === true,
      isSuperuser: row.is_superuser === true,
      bypassesRls: row.bypasses_rls === true,
      canCreateDatabaseObjects: row.can_create_database_objects === true,
      canCreatePublicObjects: row.can_create_public_objects === true,
      canSelectUsers: row.can_select_users === true,
      canSelectIdentitySessions: row.can_select_identity_sessions === true,
      canInsertIdentitySessions: row.can_insert_identity_sessions === true,
      canUpdateIdentitySessions: row.can_update_identity_sessions === true,
      canSelectOrganizations: row.can_select_organizations === true,
    };
    const leastPrivilegeVerified = privilegeChecks.isRuntimeMember
      && !privilegeChecks.isSuperuser
      && !privilegeChecks.bypassesRls
      && !privilegeChecks.canCreateDatabaseObjects
      && !privilegeChecks.canCreatePublicObjects
      && privilegeChecks.canSelectUsers
      && privilegeChecks.canSelectIdentitySessions
      && privilegeChecks.canInsertIdentitySessions
      && privilegeChecks.canUpdateIdentitySessions
      && !privilegeChecks.canSelectOrganizations;

    return json({
      requestId,
      status: "ok",
      database: "reachable",
      check: "read_only_runtime_identity",
      durationMs: Math.round(performance.now() - startedAt),
      identity: {
        databaseName: row.database_name,
        connectedRole: row.connected_role,
        sessionRole: row.session_role,
        serverVersion: row.server_version,
        databaseProjectMatchesConfiguredSupabase,
        roleIsExpected,
        privilegeChecks,
        leastPrivilegeVerified,
        identityVerified: roleIsExpected
          && databaseProjectMatchesConfiguredSupabase === true
          && leastPrivilegeVerified,
      },
    });
  } catch (error) {
    const details = safeErrorDetails(error);
    console.error("[cp02.database_probe_failed]", JSON.stringify({ requestId, ...details }));
    return json({
      requestId,
      status: "unavailable",
      database: "unreachable_or_identity_check_failed",
      dns,
      ...details,
    }, 503);
  }
}

/**
 * Vercel Authentication protects the Preview deployment at the edge.
 * This GET path is restricted to the dedicated CP02 Preview branch so it can
 * be invoked through Vercel's authenticated read-only fetch integration.
 */
export async function GET(): Promise<Response> {
  if (!isProtectedPreviewBranch()) return json({ error: "NOT_FOUND" }, 404);
  return runReadOnlyProbe();
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request) || !isProtectedPreviewBranch()) {
    return json({ error: "NOT_FOUND" }, 404);
  }
  return runReadOnlyProbe();
}
