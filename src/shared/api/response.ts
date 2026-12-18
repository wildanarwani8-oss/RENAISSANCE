import { randomUUID } from "node:crypto";
import { API_VERSION, API_VERSION_HEADER } from "./contracts.ts";
import type { ApiErrorCode, ApiFailure, ApiSuccess } from "./contracts.ts";

function resolveRequestId(requestId?: string): string {
  return requestId?.trim() ? requestId : randomUUID();
}

function versionHeaders(): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    [API_VERSION_HEADER]: API_VERSION,
  };
}

export function apiSuccess<T>(
  data: T,
  options: { status?: number; requestId?: string } = {},
): Response {
  const body: ApiSuccess<T> = {
    ok: true,
    data,
    meta: { requestId: resolveRequestId(options.requestId), apiVersion: API_VERSION },
  };

  return Response.json(body, {
    status: options.status ?? 200,
    headers: versionHeaders(),
  });
}

export function apiFailure(
  code: ApiErrorCode,
  message: string,
  options: {
    status?: number;
    requestId?: string;
    details?: Readonly<Record<string, unknown>>;
  } = {},
): Response {
  const body: ApiFailure = {
    ok: false,
    error: {
      code,
      message,
      ...(options.details ? { details: options.details } : {}),
    },
    meta: { requestId: resolveRequestId(options.requestId), apiVersion: API_VERSION },
  };

  return Response.json(body, {
    status: options.status ?? 400,
    headers: versionHeaders(),
  });
}
