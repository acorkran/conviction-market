import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get("host") || "";

  // Only apply rewrites on the app.* subdomain
  if (!hostname.startsWith("app.")) {
    return NextResponse.next();
  }

  // Skip paths that are already under /app, or are internal/static
  if (
    pathname.startsWith("/app") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // On app.verum.cx: rewrite / → /app, /create → /app/create, etc.
  const newPath = pathname === "/" ? "/app" : `/app${pathname}`;
  return NextResponse.rewrite(new URL(newPath, request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|favicon\\.png|logo\\.png|apple-touch-icon\\.png).*)"],
};
