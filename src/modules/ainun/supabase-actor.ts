import { createSupabaseIdentityAdapter } from "../identity/supabase";
import { createAinunActorResolver } from "./actor-resolver";

/**
 * Server-side entry point for resolving a trusted AINUN actor
 * from the application's Supabase-backed session.
 */
const identity = createSupabaseIdentityAdapter();

export const resolveAinunRequestActor = createAinunActorResolver(
  identity.sessions,
);
