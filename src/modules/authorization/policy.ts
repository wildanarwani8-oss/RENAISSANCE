/**
 * Fail-closed RBAC + ABAC policy evaluator.
 * No policy means no access. Explicit deny rules override allow rules.
 */

import type { Principal } from "../identity/contracts";
import { hasRequiredAssurance, minimumAssuranceForAction } from "../identity/security-policy.ts";

export interface ProtectedResource {
  readonly type: string;
  readonly id: string;
  readonly ownerId?: string;
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface AuthorizationContext {
  readonly mfaRequired?: boolean;
  readonly minimumAssurance?: "low" | "standard" | "high";
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface PolicyRule {
  readonly id: string;
  readonly effect: "allow" | "deny";
  readonly roles: readonly string[];
  readonly actions: readonly string[];
  readonly resourceTypes: readonly string[];
  readonly requireMfa?: boolean;
  readonly conditions?: Readonly<Record<string, string | number | boolean>>;
}

export interface AuthorizationDecision {
  readonly allowed: boolean;
  readonly reason: "unauthenticated" | "mfa_required" | "assurance_required" | "explicit_deny" | "policy_match" | "no_matching_policy";
  readonly policyId?: string;
}

function conditionsMatch(
  expected: PolicyRule["conditions"],
  actual: Readonly<Record<string, string | number | boolean>>,
): boolean {
  if (!expected) return true;
  return Object.entries(expected).every(([key, value]) => actual[key] === value);
}

export function authorize(
  principal: Principal | null,
  action: string,
  resource: ProtectedResource,
  policies: readonly PolicyRule[],
  context: AuthorizationContext = {},
): AuthorizationDecision {
  if (!principal) return { allowed: false, reason: "unauthenticated" };

  const minimumAssurance = context.minimumAssurance ?? minimumAssuranceForAction(action);
  if (!hasRequiredAssurance(principal, minimumAssurance)) {
    return {
      allowed: false,
      reason: minimumAssurance === "high" && !principal.identity.mfaVerified ? "mfa_required" : "assurance_required",
    };
  }
  if (context.mfaRequired && !principal.identity.mfaVerified) {
    return { allowed: false, reason: "mfa_required" };
  }

  const attributes = {
    ...Object.fromEntries(Object.entries(principal.attributes).map(([key, value]) => [`principal.${key}`, value])),
    ...Object.fromEntries(Object.entries(resource.attributes ?? {}).map(([key, value]) => [`resource.${key}`, value])),
    ...Object.fromEntries(Object.entries(context.attributes ?? {}).map(([key, value]) => [`context.${key}`, value])),
    "resource.ownerId": resource.ownerId ?? "",
    "resource.id": resource.id,
    "principal.id": principal.id,
  };

  const matches = policies.filter((policy) =>
    policy.roles.some((role) => principal.roles.includes(role)) &&
    policy.actions.includes(action) &&
    policy.resourceTypes.includes(resource.type) &&
    conditionsMatch(policy.conditions, attributes) &&
    (!policy.requireMfa || principal.identity.mfaVerified),
  );

  const deny = matches.find((policy) => policy.effect === "deny");
  if (deny) return { allowed: false, reason: "explicit_deny", policyId: deny.id };

  const allow = matches.find((policy) => policy.effect === "allow");
  if (allow) return { allowed: true, reason: "policy_match", policyId: allow.id };

  return { allowed: false, reason: "no_matching_policy" };
}
