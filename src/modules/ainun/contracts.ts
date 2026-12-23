/**
 * AINUN Core orchestration contracts.
 * Provider-neutral and deliberately separate from tool execution adapters.
 */

export type AgentRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";
export type AgentTaskOwnerType =
  | "user"
  | "organization"
  | "platform";

export type AgentTaskStatus = AgentRunStatus;

export type AgentRunAttemptStatus =
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface CreateAgentTaskInput {
  readonly ownerType: AgentTaskOwnerType;
  readonly ownerId: string;
  readonly moduleId: string;
  readonly requestedBy: string;
  readonly objective: string;
  readonly context?: Readonly<Record<string, unknown>>;
  readonly priority?: number;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
  readonly deadlineAt?: string;
}

export interface AgentRunAttempt {
  readonly id: string;
  readonly runId: string;
  readonly attemptNumber: number;
  readonly status: AgentRunAttemptStatus;
  readonly startedAt: string;
  readonly finishedAt?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly retryable: boolean;
}
export type ToolRisk =
  | "read"
  | "write"
  | "external"
  | "destructive"
  | "financial"
  | "production";

export interface AgentTask {
  readonly id: string;
  readonly objective: string;
  readonly requestedBy: string;
  readonly createdAt: string;
  readonly context?: Readonly<Record<string, unknown>>;
}

export interface AgentRun {
  readonly id: string;
  readonly taskId: string;
  readonly agentId: string;
  readonly status: AgentRunStatus;
  readonly startedAt?: string;
  readonly finishedAt?: string;
}

export interface ToolCapability {
  readonly toolId: string;
  readonly actions: readonly string[];
  readonly resourcePatterns: readonly string[];
  readonly risk: ToolRisk;
}

export interface AgentCapabilityGrant {
  readonly agentId: string;
  readonly capabilities: readonly ToolCapability[];
  readonly expiresAt: string;
}

export interface ToolInvocation {
  readonly runId: string;
  readonly agentId: string;
  readonly toolId: string;
  readonly action: string;
  readonly resource: string;
  readonly requestId: string;
}

export interface HumanApproval {
  /** Approval records must come from a trusted server-side approval store. */
  readonly approvalId: string;
  readonly status: "approved" | "rejected";
  readonly approverSubject: string;
  readonly approverRole: "ceo" | "other";
  readonly invocation: Pick<
    ToolInvocation,
    "runId" | "agentId" | "toolId" | "action" | "resource" | "requestId"
  >;
  readonly expiresAt: string;
}

export type ToolAuthorizationReason =
  | "capability_missing"
  | "grant_expired"
  | "approval_required"
  | "approval_missing"
  | "approval_rejected"
  | "approval_invalid"
  | "authorized";

export interface ToolAuthorizationDecision {
  readonly allowed: boolean;
  readonly reason: ToolAuthorizationReason;
  readonly approvalId?: string;
}

/**
 * Safe, provider-neutral error contract.
 * Do not place secrets, stack traces, or raw provider responses here.
 */
export type AgentRuntimeErrorCode =
  | "invalid_task"
  | "unauthorized"
  | "approval_required"
  | "provider_unavailable"
  | "timeout"
  | "cancelled"
  | "internal";

export interface AgentRuntimeError {
  readonly code: AgentRuntimeErrorCode;
  readonly message: string;
  readonly retryable: boolean;
  readonly requestId?: string;
}

/** Explicit success/failure result for Runtime operations. */
export type AgentRuntimeResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly error: AgentRuntimeError;
    };

export interface AgentRuntime {
  run(task: AgentTask): Promise<AgentRuntimeResult<AgentRun>>;
  cancel(runId: string, requestedBy: string): Promise<void>;
}
