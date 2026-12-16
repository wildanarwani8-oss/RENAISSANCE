/**
 * AINUN Core orchestration contracts.
 * Provider-neutral and deliberately separate from tool execution adapters.
 */

export type AgentRunStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type ToolRisk = "read" | "write" | "external" | "destructive" | "financial" | "production";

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
  readonly invocation: Pick<ToolInvocation, "runId" | "agentId" | "toolId" | "action" | "resource" | "requestId">;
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

export interface AgentRuntime {
  run(task: AgentTask): Promise<AgentRun>;
  cancel(runId: string, requestedBy: string): Promise<void>;
}
