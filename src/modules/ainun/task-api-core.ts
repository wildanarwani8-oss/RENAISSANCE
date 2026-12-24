
import { createHash, randomUUID } from "node:crypto";
import type {
  AgentTaskOwnerType,
  AgentTaskStatus,
  CreateAgentTaskInput,
} from "./contracts";
import type { AuthenticatedAinunActor } from "./actor-resolver";
import { apiFailure, apiSuccess } from "../../shared/api/response.ts";
import { noStore } from "../../shared/api/no-store.ts";

const STATUSES: readonly AgentTaskStatus[] = [
  "queued", "running", "succeeded", "failed", "cancelled",
];

interface TaskApiDependencies {
  resolveActor(request: Request): Promise<AuthenticatedAinunActor | null>;
  isAllowedOrigin(origin: string | null): boolean;
  isValidCsrf(request: Request): boolean;
  createTask(actor: AuthenticatedAinunActor, input: CreateAgentTaskInput): Promise<unknown>;
  listTasks(actor: AuthenticatedAinunActor, options: {
    ownerType?: Exclude<AgentTaskOwnerType, "platform">;
    ownerId?: string;
    status?: AgentTaskStatus;
    limit: number;
    offset: number;
  }): Promise<unknown[]>;
  getTaskById(actor: AuthenticatedAinunActor, id: string): Promise<unknown | null>;
}

function failure(
  code: Parameters<typeof apiFailure>[0],
  message: string,
  status: number,
  requestId: string,
): Response {
  return noStore(apiFailure(code, message, { status, requestId }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCreateInput(
  body: unknown,
  userId: string,
  idempotencyKey: string | null,
): CreateAgentTaskInput | null {
  if (!isRecord(body)) return null;

  const ownerType = body.ownerType;
  if (ownerType !== "user" && ownerType !== "organization") return null;

  const ownerId = ownerType === "user" ? userId : body.ownerId;
  if (typeof ownerId !== "string" || !ownerId.trim()) return null;

  if (typeof body.moduleId !== "string" || typeof body.objective !== "string") return null;

  if (
    idempotencyKey === null ||
    !idempotencyKey.trim() ||
    idempotencyKey.length > 180
  ) return null;

  if (body.context !== undefined && !isRecord(body.context)) return null;

  if (
    body.priority !== undefined &&
    (!Number.isInteger(body.priority) ||
      (body.priority as number) < 1 ||
      (body.priority as number) > 5)
  ) return null;

  if (
    body.deadlineAt !== undefined &&
    (typeof body.deadlineAt !== "string" ||
      !Number.isFinite(Date.parse(body.deadlineAt)))
  ) return null;

  const normalized = {
    ownerType: ownerType as AgentTaskOwnerType,
    ownerId,
    moduleId: body.moduleId.trim(),
    objective: body.objective.trim(),
    context: body.context ?? {},
    priority: body.priority ?? 3,
    ...(typeof body.deadlineAt === "string"
      ? { deadlineAt: body.deadlineAt }
      : {}),
  };

  const requestFingerprint = createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");

  return {
    ...normalized,
    idempotencyKey,
    requestFingerprint,
  } as CreateAgentTaskInput;
}

export function createTaskApiHandlers(deps: TaskApiDependencies) {
  async function authenticatedActor(request: Request, requestId: string) {
    try {
      const actor = await deps.resolveActor(request);
      return actor ?? failure(
        "UNAUTHENTICATED",
        "Sesi masuk tidak tersedia atau sudah berakhir.",
        401,
        requestId,
      );
    } catch {
      return failure(
        "SERVICE_UNAVAILABLE",
        "Layanan identitas sementara tidak tersedia.",
        503,
        requestId,
      );
    }
  }

  async function POST(request: Request): Promise<Response> {
    const requestId = randomUUID();

    if (
      !deps.isAllowedOrigin(request.headers.get("origin")) ||
      !deps.isValidCsrf(request)
    ) {
      return failure("FORBIDDEN", "Asal atau token keamanan permintaan tidak valid.", 403, requestId);
    }

    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return failure("BAD_REQUEST", "Gunakan format JSON.", 400, requestId);
    }

    const actor = await authenticatedActor(request, requestId);
    if (actor instanceof Response) return actor;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failure("BAD_REQUEST", "Isi permintaan tidak valid.", 400, requestId);
    }

    const input = parseCreateInput(
      body,
      actor.userId,
      request.headers.get("idempotency-key"),
    );

    if (!input) {
      return failure("BAD_REQUEST", "Data tugas atau Idempotency-Key tidak valid.", 400, requestId);
    }

    try {
      const task = await deps.createTask(actor, input);
      return noStore(apiSuccess(task, { status: 201, requestId }));
    } catch (error) {
      const code = error instanceof Error ? error.message : "";

      if (
        code.startsWith("AINUN_INVALID_") ||
        code === "AINUN_UNSUPPORTED_TASK_OWNER" ||
        code === "AINUN_USER_TASK_OWNER_MISMATCH"
      ) {
        return failure("BAD_REQUEST", "Data tugas tidak memenuhi ketentuan.", 400, requestId);
      }

      if (code === "AINUN_IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST") {
        return failure("CONFLICT", "Idempotency-Key sudah digunakan untuk permintaan berbeda.", 409, requestId);
      }

      return failure("SERVICE_UNAVAILABLE", "Penyimpanan tugas sementara tidak tersedia.", 503, requestId);
    }
  }

  async function GET(request: Request): Promise<Response> {
    const requestId = randomUUID();
    const actor = await authenticatedActor(request, requestId);
    if (actor instanceof Response) return actor;

    const url = new URL(request.url);
    const ownerType = url.searchParams.get("ownerType");
    const ownerId = url.searchParams.get("ownerId");
    const status = url.searchParams.get("status");
    const rawLimit = url.searchParams.get("limit");
    const rawOffset = url.searchParams.get("offset");
    const limit = rawLimit === null ? 50 : Number(rawLimit);
    const offset = rawOffset === null ? 0 : Number(rawOffset);

    if (
      (ownerType !== null && ownerType !== "user" && ownerType !== "organization") ||
      (status !== null && !STATUSES.includes(status as AgentTaskStatus)) ||
      !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      !Number.isInteger(offset) || offset < 0
    ) {
      return failure("BAD_REQUEST", "Filter atau paginasi tidak valid.", 400, requestId);
    }

    try {
      const tasks = await deps.listTasks(actor, {
        ...(ownerType ? { ownerType: ownerType as Exclude<AgentTaskOwnerType, "platform"> } : {}),
        ...(ownerId ? { ownerId } : {}),
        ...(status ? { status: status as AgentTaskStatus } : {}),
        limit,
        offset,
      });

      return noStore(apiSuccess({ items: tasks, limit, offset }, { requestId }));
    } catch {
      return failure("SERVICE_UNAVAILABLE", "Daftar tugas sementara tidak tersedia.", 503, requestId);
    }
  }

  async function GET_BY_ID(request: Request, taskId: string): Promise<Response> {
    const requestId = randomUUID();
    const actor = await authenticatedActor(request, requestId);
    if (actor instanceof Response) return actor;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(taskId)) {
      return failure("BAD_REQUEST", "ID tugas tidak valid.", 400, requestId);
    }

    try {
      const task = await deps.getTaskById(actor, taskId);
      if (!task) return failure("NOT_FOUND", "Tugas tidak ditemukan.", 404, requestId);
      return noStore(apiSuccess(task, { requestId }));
    } catch {
      return failure("SERVICE_UNAVAILABLE", "Detail tugas sementara tidak tersedia.", 503, requestId);
    }
  }

  return { POST, GET, GET_BY_ID };
}
