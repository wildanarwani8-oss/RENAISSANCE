export type DataOwnerType = "user" | "organization" | "platform";

export interface DataOwnership {
  readonly ownerType: DataOwnerType;
  readonly ownerId: string;
  readonly moduleId: string;
}

export interface DataAccessActor {
  readonly userId: string;
  readonly organizationIds: readonly string[];
  readonly platformAdmin: boolean;
}

/**
 * Every module-owned record has one explicit owner. A caller must prove
 * membership in that owner scope before reading or mutating the record.
 */
export function canAccessOwnedData(
  ownership: DataOwnership,
  actor: DataAccessActor,
): boolean {
  if (!ownership.ownerId || !ownership.moduleId || !actor.userId) return false;

  switch (ownership.ownerType) {
    case "user":
      return ownership.ownerId === actor.userId;
    case "organization":
      return actor.organizationIds.includes(ownership.ownerId);
    case "platform":
      return actor.platformAdmin;
    default:
      return false;
  }
}

/** Modules may mutate only data they own; cross-module access uses contracts. */
export function canModuleMutateData(
  requestingModuleId: string,
  ownership: DataOwnership,
): boolean {
  return Boolean(requestingModuleId) && requestingModuleId === ownership.moduleId;
}

export function assertDataAccess(
  ownership: DataOwnership,
  actor: DataAccessActor,
): void {
  if (!canAccessOwnedData(ownership, actor)) {
    throw new Error("DATA_ACCESS_DENIED");
  }
}

export function assertModuleOwnership(
  requestingModuleId: string,
  ownership: DataOwnership,
): void {
  if (!canModuleMutateData(requestingModuleId, ownership)) {
    throw new Error("MODULE_DATA_OWNERSHIP_VIOLATION");
  }
}
