import type { IdentityProviderAdapter } from "./contracts";

/**
 * Server-process registration point for an approved identity provider adapter.
 * No adapter is installed by default: application routes must fail closed.
 */
let identityProvider: IdentityProviderAdapter | null = null;
export function registerIdentityProviderAdapter(adapter: IdentityProviderAdapter): void {
  identityProvider = adapter;
}
export function getIdentityProviderAdapter(): IdentityProviderAdapter | null {
  return identityProvider;
}
