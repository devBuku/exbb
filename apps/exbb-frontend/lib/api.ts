import { HTTP_BACKEND_URL } from "@/app/config";

export class ApiClientError extends Error {
  status: number;
  errors?: unknown[];

  constructor(status: number, message: string, errors?: unknown[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  redirectOn401?: boolean;
}

function isAuthPage(pathname: string): boolean {
  return pathname === "/signin" || pathname === "/signup";
}

function redirectToSignin(): void {
  if (typeof window === "undefined") return;
  if (isAuthPage(window.location.pathname)) return;

  // Clear stale/expired token cookie before navigating so proxy.ts does not bounce back.
  fetch(`${HTTP_BACKEND_URL}/api/auth/logout`, {
    method: "POST",
    credentials: "include",
  }).catch(() => {});

  const next = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/signin?next=${encodeURIComponent(next)}`);
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { body, headers, redirectOn401 = true, ...init } = options;

  const response = await fetch(`${HTTP_BACKEND_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && redirectOn401) {
    redirectToSignin();
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data?.message === "string" ? data.message : "Something went wrong";
    const errors = Array.isArray(data?.errors) ? data.errors : undefined;
    throw new ApiClientError(response.status, message, errors);
  }

  return data as T;
}
