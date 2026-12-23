import {
  and,
  desc,
  eq,
  type SQL,
} from "drizzle-orm";
import { agentTasks, type AgentTaskRecord } from "@/db/schema";
import {
  withAinunUserContext,
  type AuthenticatedAinunActor,
} from "./persistence-context";
import type {
  AgentTaskOwnerType,
  AgentTaskStatus,
  CreateAgentTaskInput,
} from "./contracts";

export interface ListAgentTasksOptions {
  readonly ownerType?: Exclude<AgentTaskOwnerType, "platform">;
  readonly ownerId?: string;
  readonly status?: AgentTaskStatus;
  readonly limit?: number;
  readonly offset?: number;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_TRANSITIONS: Readonly<Record<AgentTaskStatus, readonly AgentTaskStatus[]>> = {
  queued: ["running", "cancelled"],
  running: ["succeeded", "failed", "cancelled"],
  succeeded: [],
  failed: [],
  cancelled: [],
};

function requireText(value: unknown, field: string, maxLength: number): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    throw new Error("AINUN_INVALID_" + field.toUpperCase());
  }
}

function validateActor(actor: AuthenticatedAinunActor): void {
  if (!actor || typeof actor.userId !== "string" || !UUID_PATTERN.test(actor.userId)) {
    throw new Error("AINUN_AUTHENTICATED_USER_REQUIRED");
  }
}

function validateCreateInput(
  actor: AuthenticatedAinunActor,
  input: CreateAgentTaskInput,
): void {
  validateActor(actor);
  if (!input || (input.ownerType !== "user" && input.ownerType !== "organization")) {
    throw new Error("AINUN_UNSUPPORTED_TASK_OWNER");
  }
  requireText(input.ownerId, "owner_id", 180);
  requireText(input.moduleId, "module_id", 120);
  requireText(input.objective, "objective", 20_000);
  requireText(input.idempotencyKey, "idempotency_key", 180);
  requireText(input.requestFingerprint, "request_fingerprint", 64);
  if (!/^[0-9a-f]{64}$/i.test(input.requestFingerprint)) {
    throw new Error("AINUN_INVALID_REQUEST_FINGERPRINT");
  }

  if (input.requestedBy !== actor.userId) {
    throw new Error("AINUN_REQUESTER_MUST_MATCH_AUTHENTICATED_ACTOR");
  }
  if (input.ownerType === "user" && input.ownerId !== actor.userId) {
    throw new Error("AINUN_USER_TASK_OWNER_MISMATCH");
  }
  if (input.ownerType === "organization" && !UUID_PATTERN.test(input.ownerId)) {
    throw new Error("AINUN_INVALID_ORGANIZATION_ID");
  }
  if (
    input.priority !== undefined &&
    (!Number.isInteger(input.priority) || input.priority < 1 || input.priority > 5)
  ) {
    throw new Error("AINUN_INVALID_PRIORITY");
  }
  if (
    input.context !== undefined &&
    (typeof input.context !== "object" || input.context === null || Array.isArray(input.context))
  ) {
    throw new Error("AINUN_INVALID_CONTEXT");
  }
  if (input.deadlineAt !== undefined && !Number.isFinite(Date.parse(input.deadlineAt))) {
    throw new Error("AINUN_INVALID_DEADLINE");
  }
}

export function canTransitionAgentTask(
  current: AgentTaskStatus,
  next: AgentTaskStatus,
): boolean {
  return ALLOWED_TRANSITIONS[current]?.includes(next) ?? false;
}

/**
 * Creates a task with owner-scoped idempotency.
 * The authenticated actor is authoritative; platform-owned tasks are intentionally
 * unavailable until a separate trusted platform-admin context exists.
 */
export async function createTask(
  actor: AuthenticatedAinunActor,
  input: CreateAgentTaskInput,
): Promise<AgentTaskRecord> {
  validateCreateInput(actor, input);

  return withAinunUserContext(actor, async (tx) => {
    const [created] = await tx
      .insert(agentTasks)
      .values({
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        moduleId: input.moduleId,
        requestedBy: actor.userId,
        objective: input.objective.trim(),
        context: input.context ?? {},
        priority: input.priority ?? 3,
        idempotencyKey: input.idempotencyKey,
        requestFingerprint: input.requestFingerprint,
        deadlineAt: input.deadlineAt ? new Date(input.deadlineAt) : null,
      })
      .onConflictDoNothing({
        target: [
          agentTasks.ownerType,
          agentTasks.ownerId,
          agentTasks.moduleId,
          agentTasks.idempotencyKey,
        ],
      })
      .returning();

    if (created) return created;

    const [existing] = await tx
      .select()
      .from(agentTasks)
      .where(and(
        eq(agentTasks.ownerType, input.ownerType),
        eq(agentTasks.ownerId, input.ownerId),
        eq(agentTasks.moduleId, input.moduleId),
        eq(agentTasks.idempotencyKey, input.idempotencyKey),
      ))
      .limit(1);

    if (!existing) throw new Error("AINUN_TASK_IDEMPOTENCY_LOOKUP_FAILED");
    if (existing.requestFingerprint !== input.requestFingerprint) {
      throw new Error("AINUN_IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST");
    }
    return existing;
  });
}

/** Returns null when the task does not exist or is not visible under RLS. */
export async function getTaskById(
  actor: AuthenticatedAinunActor,
  taskId: string,
): Promise<AgentTaskRecord | null> {
  validateActor(actor);
  if (!UUID_PATTERN.test(taskId)) throw new Error("AINUN_INVALID_TASK_ID");

  return withAinunUserContext(actor, async (tx) => {
    const [task] = await tx
      .select()
      .from(agentTasks)
      .where(eq(agentTasks.id, taskId))
      .limit(1);
    return task ?? null;
  });
}

/** Lists only rows visible to the authenticated actor through PostgreSQL RLS. */
export async function listTasks(
  actor: AuthenticatedAinunActor,
  options: ListAgentTasksOptions = {},
): Promise<AgentTaskRecord[]> {
  validateActor(actor);
  if (options.ownerType === "platform") throw new Error("AINUN_PLATFORM_TASK_ACCESS_UNAVAILABLE");
  if (options.ownerId !== undefined) requireText(options.ownerId, "owner_id", 180);

  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("AINUN_INVALID_LIMIT");
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("AINUN_INVALID_OFFSET");
  }

  return withAinunUserContext(actor, async (tx) => {
    const filters: SQL[] = [];
    if (options.ownerType) filters.push(eq(agentTasks.ownerType, options.ownerType));
    if (options.ownerId) filters.push(eq(agentTasks.ownerId, options.ownerId));
    if (options.status) filters.push(eq(agentTasks.status, options.status));

    const query = tx.select().from(agentTasks);
    const rows = filters.length
      ? await query.where(and(...filters)).orderBy(desc(agentTasks.createdAt)).limit(limit).offset(offset)
      : await query.orderBy(desc(agentTasks.createdAt)).limit(limit).offset(offset);
    return rows;
  });
}

/**
 * Performs an optimistic status transition. Callers must supply the status they
 * observed; a concurrent update causes a conflict instead of silently winning.
 */
export async function updateTaskStatus(
  actor: AuthenticatedAinunActor,
  taskId: string,
  expectedStatus: AgentTaskStatus,
  nextStatus: AgentTaskStatus,
): Promise<AgentTaskRecord> {
  validateActor(actor);
  if (!UUID_PATTERN.test(taskId)) throw new Error("AINUN_INVALID_TASK_ID");
  if (!canTransitionAgentTask(expectedStatus, nextStatus)) {
    throw new Error("AINUN_INVALID_TASK_STATUS_TRANSITION");
  }

  return withAinunUserContext(actor, async (tx) => {
    const now = new Date();
    const terminal = nextStatus === "succeeded" || nextStatus === "failed" || nextStatus === "cancelled";
    const [updated] = await tx
      .update(agentTasks)
      .set({
        status: nextStatus,
        updatedAt: now,
        ...(terminal ? { finishedAt: now } : {}),
      })
      .where(and(
        eq(agentTasks.id, taskId),
        eq(agentTasks.status, expectedStatus),
      ))
      .returning();

    if (updated) return updated;

    const [current] = await tx
      .select()
      .from(agentTasks)
      .where(eq(agentTasks.id, taskId))
      .limit(1);
    if (!current) throw new Error("AINUN_TASK_NOT_FOUND");
    throw new Error("AINUN_TASK_STATUS_CONFLICT");
  });
}
