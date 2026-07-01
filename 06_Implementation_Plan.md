# Implementation Plan
**Product:** Threadline — Fabric & Order Management SaaS
**Target:** ~25 working days, solo developer, MVP scope only (Phase 2 features explicitly excluded from this plan)
**Version:** 1.0 — Draft

---

## Phase Breakdown

| Phase | Days | Deliverable | Depends on |
|---|---|---|---|
| 1. Discovery & scoping | 1-2 | Final MVP feature cut locked (this set of 7 documents serves as that lock) | — |
| 2. Architecture & setup | 1-2 | Next.js project initialized, Prisma schema migrated against Supabase, Clerk org auth wired up, skeleton deployed to Vercel | Phase 1 |
| 3. Core data model & CRUD | 3-4 | Order creation form, orders list, basic detail view, all backed by real Prisma queries | Phase 2 |
| 4. Auth, roles & tenant isolation | 2-3 | Owner/Production Manager roles enforced, every query scoped to `organizationId`, Buyer magic-link auth working | Phase 2, 3 |
| 5. Production pipeline & realtime | 3-4 | Stage stepper UI, "advance stage" action, Supabase Realtime wired so Buyer view updates live | Phase 3, 4 |
| 6. Buyer portal | 2-3 | Stripped-down read-only view, invite generation, expiring magic links | Phase 4, 5 |
| 7. Billing | 3-4 | Stripe Checkout, Customer Portal link, webhook handler updating `Subscription`, plan-based feature gating | Phase 2 |
| 8. Fabric inventory & dashboard | 2-3 | Inventory table with manual adjustments, Owner dashboard with stat cards and the at-risk-orders view | Phase 3 |
| 9. Polish, testing, deploy checklist | 3-4 | Cross-role manual test pass, input validation audit (see Security doc), production environment variables set, custom domain live | All previous phases |

**Total: 20-29 days**, consistent with the earlier MVP timeline estimate — this plan is the same shape, just mapped onto Threadline's specific features.

## Sequencing Notes

- Phases 3 and 7 (core CRUD and billing) can run in parallel once Phase 2 is done, since they don't depend on each other — billing gates access to the app, but doesn't need the order model to exist yet to build the Stripe integration itself.
- Phase 5 (realtime) is the riskiest phase technically, since it's the one genuinely new piece (Supabase Realtime channels scoped per order) rather than a repeat of AKS-Store patterns. Budget the upper end of its estimate, not the lower end.
- Don't start Phase 9 polish until the 2-3 SMK Sons pilot factories have actually clicked through Phases 3-8 once, even in a rough state — real feedback before polish prevents polishing the wrong things.

## Definition of Done for v1

- A factory owner can sign up, invite a production manager, and reach an active or trialing subscription state without any manual intervention.
- A production manager can create an order and move it through every stage to Shipped.
- A buyer with an invite link sees the correct, live-updating status for their order and nothing belonging to any other organization.
- A failed Stripe payment correctly moves the organization to `PAST_DUE` and the in-app banner reflects it.
