import type { SessionVerifier } from "@/modules/identity/contracts";

export interface AuthenticatedAinunActor {
  readonly userId: string;
}

const issuedActors = new WeakSet<object>();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createAinunActorResolver(verifier: SessionVerifier) {
  return async function resolveAinunActor(
    request: Request,
  ): Promise<AuthenticatedAinunActor | null> {
    const principal = await verifier.verify(request);

    if (principal === null) return null;

    if (
      typeof principal.id !== "string" ||
      !UUID_PATTERN.test(principal.id)
    ) {
      throw new Error("AINUN_INVALID_VERIFIED_PRINCIPAL");
    }

    const actor = Object.freeze({ userId: principal.id });
    issuedActors.add(actor);
    return actor;
  };
}

export function assertAinunActor(
  actor: AuthenticatedAinunActor,
): asserts actor is AuthenticatedAinunActor {
  if (
    typeof actor !== "object" ||
    actor === null ||
    !issuedActors.has(actor) ||
    !UUID_PATTERN.test(actor.userId)
  ) {
    throw new Error("AINUN_UNTRUSTED_ACTOR");
  }
}
