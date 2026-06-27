import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

const publicPaths = ["/connexion", "/api/auth/login", "/api/auth/logout"];

function isPublicAsset(pathname: string) {
  return pathname.startsWith("/_next/")
    || pathname === "/favicon.ico"
    || pathname === "/robots.txt"
    || pathname === "/sitemap.xml"
    || /\.[a-zA-Z0-9]+$/.test(pathname);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublicAsset(pathname) || publicPaths.includes(pathname)) {
    if (pathname === "/connexion") {
      const valid = await verifySessionToken(request.cookies.get(AUTH_COOKIE_NAME)?.value);
      if (valid) return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  const valid = await verifySessionToken(request.cookies.get(AUTH_COOKIE_NAME)?.value);
  if (valid) return NextResponse.next();

  const loginUrl = new URL("/connexion", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
