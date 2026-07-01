# Technical Requirements Document (TRD)
**Product:** Threadline — Fabric & Order Management SaaS
**Version:** 1.0 — Draft

---

## 1. Architecture Overview

Single Next.js application (App Router) handling both frontend rendering and backend logic via Server Actions and Route Handlers — no separate backend service to deploy or manage. Postgres (hosted on Supabase) is the single source of truth, accessed through Prisma. Supabase Realtime broadcasts row-level changes from the `Order` and `OrderStageHistory` tables directly to subscribed clients, replacing the need for a custom WebSocket server.

```
Browser (Owner/Manager) ──┐
                           ├──> Next.js App (Vercel) ──> Prisma ──> Postgres (Supabase)
Browser (Buyer, read-only)─┘                │                         │
                                             │                         └──> Realtime channel ──> pushes
                                             ├──> Clerk (auth + orgs)         live updates to
                                             ├──> Stripe (billing)            subscribed browsers
                                             ├──> Cloudflare R2 (files)
                                             └──> Resend (email)
```

## 2. Tech Stack

| Layer | Choice | Reasoning |
|---|---|---|
| Frontend/Backend | Next.js (App Router) + TypeScript | One framework, one deploy target, matches existing skillset |
| Styling/UI | Tailwind CSS + shadcn/ui | Fast, consistent component build-out |
| Database | Supabase Postgres | Postgres + native Realtime, avoids a separate WebSocket server |
| ORM | Prisma | Type-safe queries, schema-as-code, migrations |
| Auth & multi-tenancy | Clerk (Organizations) | Multi-tenant orgs, roles, and invitations out of the box |
| Billing | Stripe Billing + Customer Portal | Industry-standard subscriptions, webhook-driven state |
| File storage | Cloudflare R2 | Fabric photos, QC images, shipment documents |
| Email | Resend | Transactional email (invites, status digests) |
| Hosting | Vercel | Zero-config Next.js deploys, preview environments |

## 3. Data Flow

**Standard request**: Browser → Next.js Server Action/Route Handler → Prisma → Postgres → response. All tenant-scoped queries filter by `organizationId` resolved from the authenticated Clerk session — never trust a client-supplied org ID.

**Realtime stage update**: Production Manager updates a stage → Prisma write to `OrderStageHistory` → Supabase Realtime detects the row insert → pushes to any client subscribed to that order's channel (the Buyer's open dashboard tab) → UI updates without a refresh.

**Billing event**: Stripe webhook fires (`checkout.session.completed`, `invoice.payment_failed`, `customer.subscription.updated`, etc.) → Route Handler verifies the Stripe signature → updates the `Subscription` row → gates feature access accordingly on next request.

## 4. Third-Party Integration Responsibilities

- **Clerk**: identity, organization membership, role assignment, session management. The app never stores passwords.
- **Stripe**: all payment data (card details never touch the app's own servers — Stripe Checkout is hosted).
- **Supabase Realtime**: live propagation of order status only — not a general-purpose message bus.
- **Cloudflare R2**: object storage only, accessed via signed upload/download URLs, never public-write buckets.
- **Resend**: outbound transactional email only.

## 5. Non-Functional Requirements

- **Availability target**: 99.5% for v1 (single-region Vercel + Supabase is acceptable at this stage; multi-region is a later-stage concern, not a v1 requirement).
- **Realtime latency**: stage-change visibility to the buyer within 2 seconds under normal load.
- **Data isolation**: zero cross-organization data leakage — this is the single most important non-functional requirement for a multi-tenant product (see Security doc).
- **Backups**: daily automated Postgres backups (Supabase default), retained 7 days minimum at this stage.

## 6. Environments

- **Development**: local Next.js dev server against a Supabase development project, Stripe in test mode, Clerk in development instance.
- **Staging/Preview**: Vercel preview deployments per branch, pointed at the same Supabase dev project, used for pilot-customer demos before a feature ships.
- **Production**: Vercel production deployment, Supabase production project, Stripe live mode, Clerk production instance. Environment variables never shared between environments.

## 7. API Design Philosophy

Prefer Next.js Server Actions for anything triggered from the app's own UI (order creation, stage updates, invites) — no separate REST API needed for internal use. Use Route Handlers only where an external system needs to call in: Stripe webhooks, and any future public API surface. Every Server Action and Route Handler validates input with Zod before touching the database (see Security doc).
