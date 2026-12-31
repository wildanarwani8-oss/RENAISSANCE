import type { paths } from "../../../packages/contracts/generated/typescript/contracts";

type HttpMethod = "get" | "post" | "put" | "patch" | "delete";
type OperationFor<P extends keyof paths, M extends keyof paths[P]> = NonNullable<paths[P][M]>;
type OperationParameters<O> = O extends { parameters: infer P } ? P : {};
type OperationQuery<O> = OperationParameters<O> extends { query?: infer Q } ? Exclude<Q, undefined> : never;
type OperationPath<O> = OperationParameters<O> extends { path: infer P } ? P : never;
type JsonRequestBody<O> = O extends { requestBody: { content: { "application/json": infer B } } } ? B : never;
type JsonResponseContent<R> = R extends { content: { "application/json": infer C } } ? C : never;
type SuccessResponse<O> = O extends { responses: infer R }
  ? { [S in keyof R]: S extends 200 | 201 | 202 | 204 ? JsonResponseContent<R[S]> : never }[keyof R]
  : never;
type AllowedMethod<P extends keyof paths> = {
  [M in keyof paths[P] & HttpMethod]:
    NonNullable<paths[P][M]> extends { responses: unknown } ? M : never
}[keyof paths[P] & HttpMethod];
type ContractIdempotency<O> =
  OperationParameters<O> extends { header: infer H }
    ? "Idempotency-Key" extends keyof H ? { readonly idempotencyKey: string } : {}
    : {};
type ContractOptions<O> =
  Omit<ApiRequestOptions, "method" | "json" | "query"> &
  (JsonRequestBody<O> extends never ? { readonly json?: never } : { readonly json: JsonRequestBody<O> }) &
  (OperationQuery<O> extends never ? { readonly query?: never } : { readonly query?: OperationQuery<O> }) &
  (OperationPath<O> extends never ? { readonly pathParams?: never } : { readonly pathParams: OperationPath<O> }) &
  ContractIdempotency<O>;

export interface ApiClientOptions {
  readonly baseUrl: string | URL;
  readonly fetchImpl?: typeof fetch;
  readonly getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>;
  readonly defaultHeaders?: HeadersInit;
  readonly credentials?: RequestCredentials;
  readonly timeoutMs?: number;
  readonly requestIdGenerator?: () => string;
}

export interface ApiRequestOptions {
  readonly method?: string;
  readonly headers?: HeadersInit;
  readonly query?: URLSearchParams | Readonly<Record<string, string | number | boolean | null | undefined>>;
  readonly json?: unknown;
  readonly body?: BodyInit | null;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly requestId?: string;
  readonly idempotencyKey?: string;
  readonly credentials?: RequestCredentials;
  readonly cache?: RequestCache;
}

interface ApiEnvelope<T> {
  readonly ok: true;
  readonly data: T;
  readonly meta?: { readonly requestId?: string };
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: unknown;
    readonly message?: unknown;
    readonly details?: unknown;
    readonly retryable?: unknown;
  };
  readonly requestId?: unknown;
  readonly meta?: { readonly requestId?: unknown };
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly details?: unknown;
  readonly retryable: boolean;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
    retryable?: boolean;
  }) {
    super(input.message);
    this.name = "ApiClientError";
    this.status = input.status;
    this.code = input.code;
    this.requestId = input.requestId;
    this.details = input.details;
    this.retryable = input.retryable ?? (input.status >= 500 || input.status === 429);
  }
}

function resolveBaseUrl(value: string | URL): URL {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError("API baseUrl must use HTTP or HTTPS.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError("API baseUrl must not contain credentials, query, or fragment.");
  }
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
  return url;
}

function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function appendQuery(
  url: URL,
  query: ApiRequestOptions["query"],
): void {
  if (!query) return;
  const entries = query instanceof URLSearchParams
    ? query.entries()
    : Object.entries(query).filter((entry): entry is [string, string | number | boolean] => entry[1] !== null && entry[1] !== undefined);
  for (const [key, value] of entries) {
    url.searchParams.set(key, String(value));
  }
}

function isBodyInit(value: unknown): value is BodyInit {
  return typeof value === "string"
    || (typeof Blob !== "undefined" && value instanceof Blob)
    || (typeof FormData !== "undefined" && value instanceof FormData)
    || (typeof URLSearchParams !== "undefined" && value instanceof URLSearchParams)
    || (typeof ArrayBuffer !== "undefined" && value instanceof ArrayBuffer)
    || (typeof ReadableStream !== "undefined" && value instanceof ReadableStream);
}

function errorFromResponse(status: number, payload: unknown, responseRequestId?: string | null): ApiClientError {
  const body = payload && typeof payload === "object" ? payload as ApiErrorPayload : {};
  const error = body.error && typeof body.error === "object" ? body.error : {};
  const code = typeof error.code === "string" ? error.code : "HTTP_ERROR";
  const message = typeof error.message === "string" && error.message.trim()
    ? error.message
    : `API request failed with HTTP ${status}.`;
  const requestId = typeof body.requestId === "string"
    ? body.requestId
    : typeof body.meta?.requestId === "string"
      ? body.meta.requestId
      : responseRequestId || undefined;

  return new ApiClientError({
    status,
    code,
    message,
    requestId,
    details: error.details,
    retryable: typeof error.retryable === "boolean" ? error.retryable : undefined,
  });
}

export class ApiClient {
  private readonly baseUrl: URL;
  private readonly fetchImpl: typeof fetch;
  private readonly getAccessToken?: ApiClientOptions["getAccessToken"];
  private readonly defaultHeaders: Headers;
  private readonly credentials: RequestCredentials;
  private readonly timeoutMs: number;
  private readonly requestIdGenerator: () => string;

  constructor(options: ApiClientOptions) {
    this.baseUrl = resolveBaseUrl(options.baseUrl);
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.getAccessToken = options.getAccessToken;
    this.defaultHeaders = new Headers(options.defaultHeaders);
    this.credentials = options.credentials ?? "include";
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.requestIdGenerator = options.requestIdGenerator ?? createRequestId;

    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new RangeError("API timeoutMs must be a positive finite number.");
    }
  }

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    if (!path.trim() || /^[a-z][a-z\d+.-]*:\/\//i.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new TypeError("API path must be a non-empty relative path.");
    }
    const pathOnly = path.split(/[?#]/, 1)[0];
    const hasTraversal = pathOnly.split("/").some(segment => {
      try {
        const decoded = decodeURIComponent(segment);
        return decoded === "." || decoded === "..";
      } catch {
        return true;
      }
    });
    if (hasTraversal) throw new TypeError("API path must not escape the configured base path.");

    const url = new URL(path.replace(/^\/+/, ""), this.baseUrl);
    if (url.origin !== this.baseUrl.origin || !url.pathname.startsWith(this.baseUrl.pathname)) {
      throw new TypeError("API path must remain inside the configured base path.");
    }
    appendQuery(url, options.query);

    const headers = new Headers(this.defaultHeaders);
    new Headers(options.headers).forEach((value, key) => headers.set(key, value));
    headers.set("Accept", "application/json");

    const requestId = options.requestId ?? this.requestIdGenerator();
    if (requestId) headers.set("X-Request-Id", requestId);
    if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);

    if (this.getAccessToken) {
      headers.delete("Authorization");
      const token = await this.getAccessToken();
      if (token?.trim()) headers.set("Authorization", `Bearer ${token.trim()}`);
    }

    let body = options.body;
    if (options.json !== undefined) {
      if (options.body !== undefined) {
        throw new TypeError("Use either json or body, not both.");
      }
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.json);
    } else if (body !== undefined && body !== null && !isBodyInit(body)) {
      throw new TypeError("body must be a valid Fetch BodyInit value.");
    }

    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError("API timeoutMs must be a positive finite number.");
    }
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal;

    const response = await this.fetchImpl(url, {
      method: options.method ?? "GET",
      headers,
      body,
      credentials: options.credentials ?? this.credentials,
      cache: options.cache ?? "no-store",
      signal,
    });

    if (response.status === 204) return undefined as T;

    const contentType = response.headers.get("content-type") ?? "";
    let payload: unknown;
    if (contentType.includes("json")) {
      try {
        payload = await response.json();
      } catch {
        throw new ApiClientError({
          status: response.status,
          code: "INVALID_RESPONSE",
          message: "API returned invalid JSON.",
          requestId,
        });
      }
    } else {
      payload = await response.text();
      if (response.ok && payload === "") return undefined as T;
    }

    if (!response.ok) throw errorFromResponse(response.status, payload, response.headers.get("x-request-id"));

    if (payload && typeof payload === "object" && "ok" in payload) {
      const envelope = payload as { readonly ok?: unknown; readonly data?: T };
      if (envelope.ok === true && "data" in envelope) return envelope.data as T;
      if (envelope.ok === false) throw errorFromResponse(response.status, payload, response.headers.get("x-request-id"));
    }

    return payload as T;
  }
  async requestContract<
    P extends keyof paths,
    M extends AllowedMethod<P>,
  >(
    path: P,
    method: M,
    options: ContractOptions<OperationFor<P, M>>,
  ): Promise<SuccessResponse<OperationFor<P, M>> extends never ? void : SuccessResponse<OperationFor<P, M>>> {
    const pathParams = (options as { readonly pathParams?: Record<string, string | number> }).pathParams;
    const resolvedPath = String(path).replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) throw new TypeError(`Missing API path parameter: ${key}`);
      return encodeURIComponent(String(value));
    });
    if (/[{}]/.test(resolvedPath)) throw new TypeError("API path contains unresolved parameters.");
    const { pathParams: _pathParams, ...requestOptions } = options as ContractOptions<OperationFor<P, M>> & {
      readonly pathParams?: Record<string, string | number>;
    };
    return this.request(resolvedPath, {
      ...(requestOptions as ApiRequestOptions),
      method: method.toUpperCase(),
    }) as Promise<SuccessResponse<OperationFor<P, M>> extends never ? void : SuccessResponse<OperationFor<P, M>>>;
  }

}
