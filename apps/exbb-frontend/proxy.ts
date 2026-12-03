import { NextResponse, type NextRequest } from "next/server";
import { getAuthRedirect } from "./lib/auth-redirect";

export function proxy(request: NextRequest) {
  const hasToken = Boolean(request.cookies.get("token")?.value);
  const target = getAuthRedirect(
    request.nextUrl.pathname,
    hasToken,
    request.nextUrl.search,
  );

  if (target) {
    return NextResponse.redirect(new URL(target, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/canvas/:path*", "/signin", "/signup"],
};
