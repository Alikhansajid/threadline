import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Define routes to protect
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/orders(.*)",
  "/fabric(.*)",
  "/settings(.*)",
  "/onboarding(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

// Explicit matchers for protected routes, avoiding complex regex that causes build errors in Next.js 16
export const config = {
  matcher: [
    "/",
    "/sign-in(.*)",
    "/sign-up(.*)",
    "/dashboard/:path*",
    "/orders/:path*",
    "/fabric/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
    "/api/:path*",
  ],
};
