export const API_VERSION = "v1" as const;

export interface ApiMeta {
  readonly requestId: string;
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
