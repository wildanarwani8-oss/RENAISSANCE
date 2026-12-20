import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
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

function safeSqlState(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code !== "string" || !/^[0-9A-Z]{5}$/.test(code)) return null;
  return SQLSTATE_CLASSES.has(code.slice(0, 2)) ? code : null;
}

function json(body: Record<string, unknown>, status = 200): Response {
  return noStore(new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  }));
}

/**
 * Temporary CP02 R1 Preview-only probe.
 * Performs one read-only SELECT 1 using the application's actual PostgreSQL pool.
 * Never returns connection details, credentials, SQL text, or raw driver errors.
 */
async function runReadOnlyProbe(): Promise<Response> {
  const requestId = randomUUID();
  const startedAt = performance.now();

  try {
    await getDatabase().execute(sql`select 1 as connectivity_check`);
    return json({
      requestId,
      status: "ok",
      database: "reachable",
      check: "read_only_select_1",
      durationMs: Math.round(performance.now() - startedAt),
    });
  } catch (error) {
    const databaseCode = safeSqlState(error);
    console.error("[cp02.database_probe_failed]", JSON.stringify({
      requestId,
      databaseCode: databaseCode ?? "UNCLASSIFIED",
    }));
    return json({
      requestId,
      status: "unavailable",
      database: "unreachable",
      databaseCode: databaseCode ?? "UNCLASSIFIED",
    }, 503);
  }
}

/**
 * Vercel Authentication protects the Preview deployment at the edge.
 * This GET path is restricted to the dedicated CP02 Preview branch so it can
 * be invoked through Vercel's authenticated read-only fetch integration.
 */
export async function GET(): Promise<Response> {
  if (!isProtectedPreviewBranch()) {
    return json({ error: "NOT_FOUND" }, 404);
  }
  return runReadOnlyProbe();
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return json({ error: "NOT_FOUND" }, 404);
  }
  if (!isProtectedPreviewBranch()) {
    return json({ error: "NOT_FOUND" }, 404);
  }
  return runReadOnlyProbe();
}
