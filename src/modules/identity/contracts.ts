/**
 * Provider-neutral identity contracts.
 * Provider adapters own credential verification and session lifecycle.
 */
export type AssuranceLevel = "low" | "standard" | "high";
export interface AuthenticatedIdentity {
  readonly subject: string; readonly issuer: string; readonly audience: string;
  readonly issuedAt: number; readonly expiresAt: number;
  readonly assuranceLevel: AssuranceLevel; readonly mfaVerified: boolean;
}
export interface Principal {
  readonly id: string; readonly roles: readonly string[];
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly identity: AuthenticatedIdentity;
}
export interface SessionVerifier { verify(request: Request): Promise<Principal | null>; }
export interface PasswordCredentials { readonly method: "password"; readonly email: string; readonly password: string; }
export interface SessionTokens { readonly accessToken: string; readonly refreshToken: string; readonly expiresIn: number; }
export interface EstablishedSession extends SessionTokens { readonly principal: Principal; }
export interface IdentityAuthentication {
  authenticate(credentials: PasswordCredentials): Promise<EstablishedSession>;
  refresh(refreshToken: string): Promise<EstablishedSession>;
  revoke(accessToken: string): Promise<void>;
}
export interface IdentityProviderAdapter {
  readonly providerId: string;
  readonly sessions: SessionVerifier;
  readonly authentication: IdentityAuthentication;
}
export interface AuthenticationResult { readonly authenticated: boolean; readonly principal: Principal | null; }
