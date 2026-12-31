import type { IdentityProviderAdapter } from "./contracts";
import { createSupabaseIdentityAdapter } from "./supabase";
import { getIdentityProviderAdapter, registerIdentityProviderAdapter } from "./runtime";
/** Application composition root; Supabase is a compatibility adapter only. */
export function getConfiguredIdentityProvider(): IdentityProviderAdapter | null {
  const registered = getIdentityProviderAdapter();
  if (registered) return registered;
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY) return null;
  const adapter = createSupabaseIdentityAdapter();
  registerIdentityProviderAdapter(adapter);
  return adapter;
}
