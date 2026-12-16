/**
 * Provider-neutral identity contracts.
 * Implementations must be supplied by an approved identity provider adapter.
 */

export type AssuranceLevel = "low" | "standard" | "high";

export interface AuthenticatedIdentity {
  readonly subject: string;
  readonly issuer: string;
  readonly audience: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
  readonly assuranceLevel: AssuranceLevel;
  readonly mfaVerified: boolean;
}

export interface Principal {
  readonly id: string;
  readonly roles: readonly string[];
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly identity: AuthenticatedIdentity;
}

export interface SessionVerifier {
  /**
   * Verify signature, issuer, audience, expiry, revocation and required
   * authentication assurance. Return null for absent or invalid sessions.
   */
  verify(request: Request): Promise<Principal | null>;
}

export interface IdentityProviderAdapter {
  readonly providerId: string;
  readonly sessions: SessionVerifier;
}

export interface AuthenticationResult {
  readonly authenticated: boolean;
  readonly principal: Principal | null;
}
