# Security Concerns
**Product:** Threadline — Fabric & Order Management SaaS
**Version:** 1.0 — Draft

This is a multi-tenant B2B product handling a buying house's real business data and an outside export buyer's view into it — the two risks that matter most are cross-tenant data leakage and an unauthenticated party seeing more than their invite link should allow. Everything below is written with those two risks as the priority, not as a generic checklist.

---

## 1. Multi-Tenant Data Isolation (highest priority)

- Every database query that touches a tenant-scoped table (`Order`, `FabricInventoryItem`, `OrderDocument`, `NotificationLog`, etc.) must filter by `organizationId` resolved server-side from the authenticated Clerk session — **never** from a client-supplied value (query param, hidden form field, request body). A query that trusts a client-sent `organizationId` is a direct cross-tenant leak.
- Centralize this in one helper (e.g. `getOrgScopedPrisma(orgId)` or a repository-layer function) rather than repeating the `where: { organizationId }` clause by hand in every Server Action — a single forgotten clause is the realistic failure mode here, not a sophisticated attack.
- Write at least one automated test per tenant-scoped model that asserts a user from Org A cannot read or write Org B's rows, even with a guessed/enumerated ID.

## 2. Buyer Portal Access Control

- Buyer access is link-based, not a normal account — treat the magic-link token like a password reset token: generate it with a cryptographically secure random source, store only a hash of it (`BuyerInvite.tokenHash`), and give it a short expiry (recommend 7-14 days, regenerable).
- The Buyer session this produces must be scoped to exactly the order(s) it was issued for — re-derive the allowed order ID(s) from the token server-side on every request, don't trust a client-side "logged in as buyer for order X" flag.
- Rate-limit the invite-link verification endpoint specifically — it's the one unauthenticated endpoint in the app and therefore the most attractive target for token-guessing attempts.

## 3. Input Validation

- Validate every Server Action and Route Handler input with a Zod schema before it touches Prisma — quantity fields must be positive integers, dates must be real dates and not in the past for new order deadlines, enum fields (`OrderStage`, `PlanTier`) must be one of the defined values, free-text fields get a reasonable max length to prevent abuse.
- Validate on the server even though client-side validation also exists for UX — client validation is a convenience, not a security boundary, since it can always be bypassed by calling the endpoint directly.
- File uploads to Cloudflare R2: validate file type (allowlist, e.g. `image/jpeg`, `image/png`, `application/pdf`) and size limit before issuing a signed upload URL, and re-check the actual uploaded content type server-side rather than trusting the filename extension.

## 4. Rate Limiting

- Apply rate limiting at two layers: a coarse edge-level limit (Vercel's built-in rate limiting or a lightweight middleware) on all routes to absorb generic abuse, and a tighter, purpose-specific limit on sensitive endpoints.
- Specific endpoints that need their own stricter limits: the Buyer magic-link verification endpoint (a handful of attempts per IP per hour, not hundreds), the order-creation action (prevents a compromised or careless account from spamming the database), and the Stripe webhook endpoint (verify signature first, then apply a sane per-second cap so a misconfigured retry storm can't hammer the database).
- A practical implementation: Upstash Redis + `@upstash/ratelimit`, which works well with Vercel's edge runtime and doesn't require running your own Redis instance.

## 5. Stripe Webhook Security

- Verify every incoming webhook's signature against the Stripe webhook secret before processing it — an unverified webhook handler is an open door for anyone to fake a "subscription activated" event.
- Make webhook handling idempotent (check whether the event ID has already been processed before acting on it again) since Stripe retries webhooks that don't return a fast 200 response.

## 6. Authentication & Authorization

- Clerk handles credential storage entirely — the app never sees or stores a raw password.
- Enforce role checks (`OWNER` vs `PRODUCTION_MANAGER`) server-side on every action that should be Owner-only (billing changes, inviting/removing team members) — a hidden button in the UI is not access control.
- Session/JWT validation happens on every server-side request via Clerk's middleware; don't cache an "is this user an Owner" decision client-side beyond what's needed for UI state.

## 7. SQL Injection & Query Safety

- Prisma's parameterized queries provide inherent protection against classic SQL injection as long as raw SQL (`prisma.$queryRaw`) is avoided or, where genuinely needed, only used with Prisma's tagged-template parameterization — never string-concatenated raw SQL.

## 8. XSS & Content Safety

- Any user-supplied text that gets rendered (buyer name, garment style, notes fields) should go through React's default escaping — avoid `dangerouslySetInnerHTML` entirely for user-generated content.
- Uploaded documents/images served back to users should go through signed, time-limited R2 URLs rather than permanently public links, both for access control and to avoid R2 becoming an open file host.

## 9. Secrets Management

- All API keys (Stripe, Clerk, Resend, R2, database URL) live in environment variables, scoped per environment (dev/staging/prod), and are never exposed to the client bundle — double-check that nothing using a secret key accidentally ends up in a `"use client"` component or a public API response.
- Stripe's secret key and webhook signing secret are server-only; only the publishable key is ever sent to the browser.

## 10. Audit Trail

- `OrderStageHistory` already doubles as an audit log for production changes — extend the same pattern (who, what, when) to billing-affecting actions (plan changes, team member removal) so disputes have a record, which matters both for security review and for the very real business case of "who marked this order as shipped."

## 11. Dependency & Infrastructure Hygiene

- Run `npm audit` (or Snyk/Dependabot) regularly given how fast the Next.js/Stripe/Clerk SDK ecosystem moves.
- Enforce HTTPS everywhere (Vercel does this by default) and set secure, httpOnly cookies for any session data the app itself sets beyond what Clerk manages.
