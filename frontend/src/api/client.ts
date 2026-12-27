export interface FieldError {
  message: string;
  code?: string;
  param?: string;
}

/** Any response the caller did not list as expected, or no response at all (status 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly errors: FieldError[] = [],
  ) {
    super(messageFor(status, errors));
    this.name = "ApiError";
  }

  /** The message for one input, if the server rejected that input. */
  forField(param: string): string | undefined {
    return this.errors.find((error) => error.param === param)?.message;
  }
}

/** allauth sends a list of errors. Django REST Framework sends messages by field, or one detail. */
function parseErrors(payload: unknown): FieldError[] {
  if (typeof payload !== "object" || payload === null) return [];
  if ("errors" in payload && Array.isArray(payload.errors)) return payload.errors;
  if ("detail" in payload && typeof payload.detail === "string") {
    const code = "code" in payload && typeof payload.code === "string" ? payload.code : undefined;
    return [{ message: payload.detail, code }];
  }
  return Object.entries(payload).flatMap(([param, messages]) =>
    Array.isArray(messages) ? [{ param, message: String(messages[0]) }] : [],
  );
}

function messageFor(status: number, errors: FieldError[]): string {
  const [first] = errors;
  if (first) return first.message;
  if (status === 0) return "The server could not be reached. Check your connection and try again.";
  if (status === 429) return "Too many attempts. Wait a few minutes, then try again.";
  return "Something went wrong on the server. Try again shortly.";
}

export function csrfToken(): string {
  return /(?:^|;\s*)csrftoken=([^;]+)/.exec(document.cookie)?.[1] ?? "";
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Statuses besides 2xx that carry a meaningful body rather than an error. */
  accept?: number[];
}

export async function request<T>(
  path: string,
  { method = "GET", body, accept = [] }: RequestOptions = {},
): Promise<{ status: number; body: T }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRFToken"] = csrfToken();
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok && !accept.includes(response.status)) {
    throw new ApiError(response.status, parseErrors(payload));
  }
  return { status: response.status, body: payload as T };
}
