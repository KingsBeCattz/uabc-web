import { NextResponse, type NextRequest } from "next/server";

const adminHosts = new Set(["admin.uabc.app", "admin.localhost"]);

export function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
  if (!adminHosts.has(host)) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/maplibre") ||
    pathname === "/uabc-icon-green.svg" ||
    pathname === "/uabc-app-logo-white.png" ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
