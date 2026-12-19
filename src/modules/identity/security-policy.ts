import type { AssuranceLevel, Principal } from "./contracts";

export const MAX_ASSERTION_CLOCK_SKEW_SECONDS = 60;

/**
 * Validate JWT temporal claims against an injected trusted server clock.
 * Issued-at may be at most one skew window in the future; expiry may be
 * at most one skew window in the past. Older valid tokens remain usable
 * until expiry, avoiding an accidental 60-second token lifetime.
 */
export function areJwtTimeClaimsWithinClockSkew(
  issuedAtEpochSeconds: number,
  expiresAtEpochSeconds: number,
  trustedServerEpochSeconds: number,
  allowedSkewSeconds = MAX_ASSERTION_CLOCK_SKEW_SECONDS,
): boolean {
  if (![issuedAtEpochSeconds, expiresAtEpochSeconds, trustedServerEpochSeconds, allowedSkewSeconds].every(Number.isSafeInteger)) return false;
  if (issuedAtEpochSeconds <= 0 || expiresAtEpochSeconds <= issuedAtEpochSeconds ||
    trustedServerEpochSeconds <= 0 || allowedSkewSeconds < 0) return false;
  return issuedAtEpochSeconds <= trustedServerEpochSeconds + allowedSkewSeconds &&
    expiresAtEpochSeconds > trustedServerEpochSeconds - allowedSkewSeconds;
}
const ASSURANCE_RANK: Record<AssuranceLevel, number> = { low: 1, standard: 2, high: 3 };

export function isAssertionTimeWithinSkew(
  assertionEpochSeconds: number,
  trustedServerEpochSeconds: number,
  allowedSkewSeconds = MAX_ASSERTION_CLOCK_SKEW_SECONDS,
): boolean {
  if (![assertionEpochSeconds, trustedServerEpochSeconds, allowedSkewSeconds].every(Number.isSafeInteger)) return false;
  if (assertionEpochSeconds <= 0 || trustedServerEpochSeconds <= 0 || allowedSkewSeconds < 0) return false;
  return Math.abs(assertionEpochSeconds - trustedServerEpochSeconds) <= allowedSkewSeconds;
}

export function minimumAssuranceForAction(action: string): AssuranceLevel {
  const normalized = action.trim().toLowerCase();
  if (
    /^(credential|security:mfa|user:role|admin)(:|$)/.test(normalized) ||
    /(^|:)(export|delete)(:|$)/.test(normalized)
  ) return "high";
  return "standard";
}

export function hasRequiredAssurance(
  principal: Principal,
  required: AssuranceLevel,
): boolean {
  const actualRank = ASSURANCE_RANK[principal.identity.assuranceLevel];
  const requiredRank = ASSURANCE_RANK[required];
  if (!actualRank || !requiredRank || actualRank < requiredRank) return false;
  return required !== "high" || principal.identity.mfaVerified;
}
