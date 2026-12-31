import type { IdentityProviderAdapter } from "./contracts";
let identityProvider: IdentityProviderAdapter | null = null;
export function registerIdentityProviderAdapter(adapter: IdentityProviderAdapter): void {
  if (!adapter.providerId || typeof adapter.sessions?.verify !== "function") throw new TypeError("INVALID_IDENTITY_PROVIDER_ADAPTER");
  if (typeof adapter.authentication?.authenticate !== "function" || typeof adapter.authentication?.refresh !== "function" || typeof adapter.authentication?.revoke !== "function") throw new TypeError("INCOMPLETE_IDENTITY_PROVIDER_ADAPTER");
  identityProvider = adapter;
}
export function getIdentityProviderAdapter(): IdentityProviderAdapter | null { return identityProvider; }
