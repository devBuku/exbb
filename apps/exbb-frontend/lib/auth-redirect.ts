const PROTECTED_PREFIXES = ["/dashboard", "/canvas"];
const AUTH_PATHS = new Set(["/signin", "/signup"]);

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Pure redirect decision for Next.js proxy route protection.
 */
export function getAuthRedirect(
  pathname: string,
  hasToken: boolean,
  search = "",
): string | null {
  if (isProtectedPath(pathname) && !hasToken) {
    return `/signin?next=${encodeURIComponent(`${pathname}${search}`)}`;
  }

  if (AUTH_PATHS.has(pathname) && hasToken) {
    return "/dashboard";
  }

  return null;
}

/**
 * Validate ?next= query parameter so redirects stay on the same origin.
 */
export function sanitizeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/dashboard";
  }
  return next;
}
