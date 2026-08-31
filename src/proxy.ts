import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((request) => {
  const { nextUrl, auth: session } = request;
  const path = nextUrl.pathname;
  const isAuthenticated = !!session?.user;

  // Ignore static assets, media files, uploads and public sequence folder
  if (
    path.startsWith("/sequence") ||
    path.startsWith("/uploads") ||
    path.startsWith("/_next") ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf|eot|pdf|xlsx|xls|doc|docx|csv)$/i.test(path)
  ) {
    return NextResponse.next();
  }

  // Fully public routes
  const publicRoutes = [
    "/",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ];

  if (
    publicRoutes.some(
      (r) =>
        path === r ||
        path.startsWith("/buyer") ||
        path.startsWith("/api/auth") ||
        path.startsWith("/api/webhooks")
    )
  ) {
    if ((path === "/sign-in" || path === "/sign-up") && isAuthenticated) {
      const hasOrg = !!session?.user?.organizationId;
      return NextResponse.redirect(
        new URL(hasOrg ? "/dashboard" : "/invite-check", request.url)
      );
    }
    return NextResponse.next();
  }

  // Not authenticated → sign in
  if (!isAuthenticated) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(signInUrl);
  }

  const hasOrg = !!session?.user?.organizationId;

  // Semi-protected (auth required, no org required)
  const semiProtected = [
    "/onboarding",
    "/invite-check",
    "/invite-accept",
    "/invite-accepted",
    "/buyer-portal",
  ];
  if (semiProtected.some((r) => path.startsWith(r))) {
    return NextResponse.next();
  }

  // Dashboard requires org
  if (path.startsWith("/dashboard")) {
    if (!hasOrg) {
      return NextResponse.redirect(new URL("/invite-check", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon\\.ico|favicon\\.jpeg|sequence/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf|eot)$).*)",
  ],
};
