
import { Client } from "pg";

const DB_TIMEOUT_MS = 1800;
const DB_CLEANUP_TIMEOUT_MS = 250;
const IDENTITY_TIMEOUT_MS = 1500;

type ClientWithSocket = Client & {
  connection?: {
    stream?: {
      destroyed?: boolean;
      destroy: () => void;
    };
  };
};

function destroyClientSocket(client: Client): void {
  try {
    const stream = (client as ClientWithSocket).connection?.stream;

    if (stream && !stream.destroyed) {
      stream.destroy();
    }
  } catch {
    // Socket cleanup errors are intentionally hidden.
  }
}

async function closeClientBounded(client: Client): Promise<void> {
  let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      client.end().catch(() => undefined),
      new Promise<void>((resolve) => {
        cleanupTimer = setTimeout(() => {
          destroyClientSocket(client);
          resolve();
        }, DB_CLEANUP_TIMEOUT_MS);
      }),
    ]);
  } catch {
    destroyClientSocket(client);
  } finally {
    if (cleanupTimer) clearTimeout(cleanupTimer);
  }
}

export async function probeDatabase(
  externalSignal?: AbortSignal,
): Promise<boolean> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || externalSignal?.aborted) return false;

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: DB_TIMEOUT_MS,
    statement_timeout: DB_TIMEOUT_MS,
    query_timeout: DB_TIMEOUT_MS,
    application_name: "lyceum-renaissance-health",
  });

  let closePromise: Promise<void> | undefined;

  const closeClient = (): Promise<void> => {
    if (!closePromise) {
      closePromise = closeClientBounded(client);
    }
    return closePromise;
  };

  const abortProbe = () => {
    void closeClient();
  };

  client.on("error", () => {
    // Errors are handled by this bounded health probe.
  });

  externalSignal?.addEventListener("abort", abortProbe, { once: true });

  const timeout = setTimeout(abortProbe, DB_TIMEOUT_MS);

  try {
    await client.connect();

    if (externalSignal?.aborted) return false;

    await client.query("SELECT 1");

    return !externalSignal?.aborted;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortProbe);
    await closeClient();
printf '%s\n' '=== LISTENER PORT ==='
ss -ltnp | grep -E '54329|54330|54331|3001' || true

printf '%s\n' '=== DOCKER ==='
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'

printf '%s\n' '=== GIT STATUS ==='
git status --short  }
}

export async function probeIdentity(
  externalSignal?: AbortSignal,
): Promise<boolean> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key || externalSignal?.aborted) return false;

  const controller = new AbortController();
  const abortProbe = () => controller.abort();

  externalSignal?.addEventListener("abort", abortProbe, { once: true });

  const timeout = setTimeout(abortProbe, IDENTITY_TIMEOUT_MS);

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      method: "GET",
      headers: { apikey: key },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) return false;

    const payload: unknown = await response.json();

    if (!payload || typeof payload !== "object") return false;

    const health = payload as {
      name?: unknown;
      version?: unknown;
    };

    return (
      !controller.signal.aborted &&
      health.name === "GoTrue" &&
      typeof health.version === "string" &&
      health.version.length > 0
    );
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortProbe);
  }
}
