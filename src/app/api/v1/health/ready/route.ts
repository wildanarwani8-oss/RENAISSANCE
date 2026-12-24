
import { apiFailure, apiSuccess } from "@/shared/api/response";
import {
  probeDatabase,
  probeIdentity,
} from "@/shared/api/health-probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const READINESS_DEADLINE_MS = 4500;

export async function GET(): Promise<Response> {
  const controller = new AbortController();

  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;

  const deadlineReached = new Promise<[boolean, boolean]>((resolve) => {
    deadlineTimer = setTimeout(() => {
      controller.abort();
      resolve([false, false]);
    }, READINESS_DEADLINE_MS);
  });

  try {
    const checks = Promise.all([
      probeDatabase(controller.signal),
      probeIdentity(controller.signal),
    ]);

    const [databaseReady, identityReady] = await Promise.race([
      checks,
      deadlineReached,
    ]);

    if (!databaseReady || !identityReady) {
      return apiFailure(
        "SERVICE_UNAVAILABLE",
        "Required service dependencies are not ready.",
        {
          status: 503,
          details: {
            capabilities: {
              application: "available",
              data: databaseReady ? "available" : "unavailable",
              identity: identityReady ? "available" : "unavailable",
              ainunCore: "contracts_only",
            },
          },
        },
      );
    }

    return apiSuccess({
      service: "lyceum-renaissance",
      status: "ready",
      version: "v1",
      capabilities: {
        application: "available",
        data: "available",
        identity: "available",
        ainunCore: "contracts_only",
      },
      timestamp: new Date().toISOString(),
    });
  } finally {
    if (deadlineTimer) clearTimeout(deadlineTimer);
  }
}
