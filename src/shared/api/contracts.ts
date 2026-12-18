export const API_VERSION = "v1" as const;
export const API_VERSION_HEADER = "X-API-Version" as const;
export const API_SUPPORTED_VERSIONS = ["v1"] as const;
export type ApiVersion = (typeof API_SUPPORTED_VERSIONS)[number];

/**
 * Unknown API versions fail closed for remote identity/data operations.
 * Local-only app functionality is independent of this server compatibility gate.
 */
export function isSupportedApiVersion(version: string): version is ApiVersion {
  return (API_SUPPORTED_VERSIONS as readonly string[]).includes(version.trim().toLowerCase());
}

export function mayPerformRemoteOperationForVersion(version: string): boolean {
  return isSupportedApiVersion(version);
}

export interface ApiMeta {
  readonly requestId: string;
  readonly apiVersion: ApiVersion;
}

export interface ApiSuccess<T> {
  readonly ok: true;
  readonly data: T;
  readonly meta: ApiMeta;
}

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "IDENTITY_UNAVAILABLE"
  | "INTERNAL_ERROR";

export interface ApiFailure {
  readonly ok: false;
  readonly error: {
    readonly code: ApiErrorCode;
    readonly message: string;
    readonly details?: Readonly<Record<string, unknown>>;
  };
  readonly meta: ApiMeta;
}

export interface PageRequest {
  readonly limit: number;
  readonly cursor?: string;
}

export interface PageResult<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export function normalizePageLimit(value: number | null | undefined): number {
  if (!Number.isFinite(value)) return 20;
  return Math.min(100, Math.max(1, Math.trunc(value ?? 20)));
}
