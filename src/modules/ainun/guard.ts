import type {
  AgentCapabilityGrant,
  HumanApproval,
  ToolAuthorizationDecision,
  ToolInvocation,
  ToolRisk,
} from "./contracts";

const APPROVAL_REQUIRED_RISKS: readonly ToolRisk[] = [
  "write",
  "external",
  "destructive",
  "financial",
  "production",
];

function invocationMatches(
  approval: HumanApproval,
  invocation: ToolInvocation,
): boolean {
  const expected = approval.invocation;
  return expected.runId === invocation.runId
    && expected.agentId === invocation.agentId
    && expected.toolId === invocation.toolId
    && expected.action === invocation.action
    && expected.resource === invocation.resource
    && expected.requestId === invocation.requestId;
}

/**
 * Fail-closed authorization gate for AINUN tool calls.
 * The approval argument must be loaded from a trusted server-side store,
 * never accepted directly from an agent or browser request.
 */
export function authorizeToolInvocation(
  invocation: ToolInvocation,
  grant: AgentCapabilityGrant | null,
  approval: HumanApproval | null = null,
  now: Date = new Date(),
): ToolAuthorizationDecision {
  if (!grant || grant.agentId !== invocation.agentId) {
    return { allowed: false, reason: "capability_missing" };
  }

  const grantExpiry = Date.parse(grant.expiresAt);
  if (!Number.isFinite(grantExpiry) || grantExpiry <= now.getTime()) {
    return { allowed: false, reason: "grant_expired" };
  }

  const capability = grant.capabilities.find((item) =>
    item.toolId === invocation.toolId
      && item.actions.includes(invocation.action)
      && item.resourcePatterns.includes(invocation.resource),
  );

  if (!capability) return { allowed: false, reason: "capability_missing" };

  if (!APPROVAL_REQUIRED_RISKS.includes(capability.risk)) {
    return { allowed: true, reason: "authorized" };
  }

  if (!approval) return { allowed: false, reason: "approval_required" };
  if (approval.status === "rejected") {
    return { allowed: false, reason: "approval_rejected", approvalId: approval.approvalId };
  }

  const approvalExpiry = Date.parse(approval.expiresAt);
  if (
    approval.approverRole !== "ceo"
    || !approval.approverSubject
    || !Number.isFinite(approvalExpiry)
    || approvalExpiry <= now.getTime()
    || !invocationMatches(approval, invocation)
  ) {
    return { allowed: false, reason: "approval_invalid", approvalId: approval.approvalId };
  }

  return { allowed: true, reason: "authorized", approvalId: approval.approvalId };
}
