import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export default clerkMiddleware(async (auth, req) => {
  const { userId, orgId } = await auth();
  const path = req.nextUrl.pathname;

  // ── Completely public ──────────────────────────────────────────────────────
  if (
    path === "/" ||
    path.startsWith("/api/webhooks")
  ) {
    return NextResponse.next();
  }

  // ── Auth pages ─────────────────────────────────────────────────────────────
  if (path.startsWith("/sign-in") || path.startsWith("/sign-up")) {
    if (userId && orgId) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return NextResponse.next();
  }

  // ── Semi-protected: need auth, no org required ─────────────────────────────
  if (
    path === "/invite-check" ||
    path.startsWith("/invite-check/") ||
    path === "/invite-accept" ||
    path.startsWith("/invite-accept/") ||
    path === "/invite-accepted" ||
    path === "/onboarding" ||
    path === "/buyer-portal" ||
    path.startsWith("/buyer-portal/")
  ) {
    if (!userId) return NextResponse.redirect(new URL("/sign-in", req.url));
    return NextResponse.next();
  }

  // ── Dashboard: need auth + org ─────────────────────────────────────────────
  if (path.startsWith("/dashboard")) {
    if (!userId) return NextResponse.redirect(new URL("/sign-in", req.url));
    if (!orgId) return NextResponse.redirect(new URL("/invite-check", req.url));
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/buyer-portal/:path*",
    "/invite-accepted",
    "/invite-accept/:path*",
    "/invite-check/:path*",
    "/dashboard/:path*",
    "/onboarding",
    "/api/:path*",
  ],
};
