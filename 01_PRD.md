# Product Requirements Document (PRD)
**Product working name:** Threadline (placeholder — rename freely)
**Category:** B2B vertical SaaS — Fabric & Order Management for textile factories and buying houses
**Author:** Ali Khan Niazi
**Version:** 1.1 — Draft

---

## Changelog (1.0 → 1.1)

- Order intake corrected to reflect real PO structure: an order is a container for **multiple style line items** (e.g. Long Sleeve + Short Sleeve in one PO), each with its own fabric, color, price, and size breakdown — not one garment style per order.
- Production pipeline tracker corrected from a single linear status per order to **quantity-based concurrent tracking** — units can sit at multiple stages of the same order simultaneously (e.g. 500 in Cutting, 250 of those already in Stitching).
- Added Excel/PO import as a core MVP feature, not an afterthought — this is how real orders will most often enter the system.
- Clarified PWA decision: Threadline ships as an installable Progressive Web App, primarily for the Production Manager role on the factory floor. This was previously listed as "out of scope" under native mobile app; it's now explicitly in scope, distinct from a native app build.
- Minor: dashboard goal clarified to reflect unit-level (not order-count) reporting.

---

## 1. Vision

Small and mid-size Pakistani textile factories and buying houses currently track orders, production status, and buyer communication across WhatsApp threads and Excel sheets. Threadline replaces that fragmented workflow with a single system of record: a live production pipeline that the factory updates and the export buyer can see in real time, without either side chasing the other for status.

## 2. Problem Statement

- Factory owners and production managers lose time re-explaining order status to buyers over WhatsApp.
- Buyers have no visibility into where their order actually sits in production, which erodes trust and generates repeated "any update?" messages.
- Fabric stock levels are tracked informally, leading to last-minute sourcing scrambles.
- There is no single record of what changed, when, and who changed it — disputes about delays have no paper trail.
- Real orders bundle multiple styles with different fabrics, colors, and size breakdowns into one PO, and progress on each moves at a different pace — a system that only tracks "one order, one status" doesn't reflect how production actually runs.

## 3. Target Users

**Factory Owner / Admin** — runs the business, cares about on-time delivery rates, wants a single dashboard view across all active orders, pays the subscription.

**Production Manager** — logs production progress day to day (by quantity, per style, per stage), manages fabric stock, the most frequent daily user of the system — likely using it from a phone on the factory floor via the installed PWA.

**Export Buyer (read-only)** — a buying house's overseas client. Wants to check status without messaging anyone, doesn't need to log in often, doesn't need an account beyond a simple invite link.

## 4. Goals & Success Metrics

| Goal | Metric |
|---|---|
| Replace WhatsApp-based status updates | % of orders with zero manual status-update messages sent |
| Reduce time-to-update | Average time between a real production change and it being reflected in-app |
| Reflect real production accurately | Dashboard and buyer view show live unit-level progress per stage, not just an order-level status label |
| Prove real usage for the founder's own portfolio/business case | 2-3 paying or piloting factories within 90 days of launch |
| Sustainable recurring revenue | $X MRR target set after pilot pricing feedback (see pricing doc) |

## 5. Core Features — MVP (v1)

1. **Organization accounts** — one organization per factory/buying house, created at signup.
2. **Roles** — Owner/Admin, Production Manager, Buyer (read-only, invite-only, no password required ideally — magic link).
3. **Order intake (manual)** — buyer name, PO number, deadline, plus one or more **style line items** per order, each with item code, style name, fabric type/GSM, color, unit price, and a size breakdown (e.g. S/M/L/XL/2XL quantities).
4. **Order intake (Excel/PO import)** — an "Import PO" upload flow that parses an Excel file (matching the structure of a real buying-house PO/invoice) and auto-creates the order and its style line items, rather than requiring manual re-entry of data that already exists in the buyer's PO file.
5. **Production progress tracking (quantity-based)** — progress is logged as a quantity completed at a given stage, per style line item, not as a single status for the whole order. Multiple stages can be partially complete on the same line item at the same time (e.g. of 1,000 total units: 500 logged at Cutting, 250 of those already logged at Stitching). Fixed stage sequence: Cutting → Stitching → Dyeing/Printing → Finishing → QC → Packed → Shipped, with the unlogged remainder of a line item's quantity implicitly sitting in a "Confirmed & Sourcing" pre-production state.
6. **Real-time status propagation** — logged progress is reflected on the buyer's view and the owner dashboard immediately, no refresh needed.
7. **Buyer portal** — read-only view scoped to that buyer's own order(s) only, showing live per-style stage progress, not just a single order-level label.
8. **Fabric/inventory log** — manual stock entries by type, GSM, color; manual increment/decrement.
9. **Dashboard** — unit-level production distribution across stages (not order counts), active orders with days-to-deadline, visual flag on anything at risk of being late.
10. **Subscription billing** — Starter / Growth / Scale tiers (see pricing doc), Stripe-based subscription billing (implementation detail — direct Stripe Checkout/webhooks vs. Clerk Billing as the management layer on top of Stripe — to be finalized during the billing build phase).
11. **Installable PWA** — the app is installable to a home screen (manifest + service worker), primarily so the Production Manager can use it like a native app on the factory floor, with offline queuing for progress logs when connectivity drops.

## 6. Phase 2 Features (explicitly deferred)

- WhatsApp Business API notifications on stage change.
- Digital QC checklist with photo upload per stage.
- Analytics: average time spent per stage, bottleneck identification across orders.
- Multi-order calendar / Gantt view.
- Automated low-stock fabric alerts.
- PDF generation for packing lists and shipment documents.
- AI-assisted production-time forecasting based on historical stage durations.

## 7. Out of Scope (v1)

- Payroll, HR, or worker attendance tracking.
- Accounting/bookkeeping beyond the subscription invoice itself.
- **Native mobile app** (a true iOS/Android app via React Native, Flutter, etc.) — the installable PWA (see Core Features) covers the on-floor mobile use case without a separate native codebase.
- Multi-currency billing beyond USD.
- Public marketplace or buyer-discovery features — this is a private tool between a factory and its existing buyers, not a sourcing platform.

## 8. Assumptions

- Pilot customers come from the founder's existing SMK Sons network, removing pure cold-acquisition risk for the first 2-3 accounts.
- Buyers are willing to click a link and view a web page; no app installation required on the buyer's side.
- Factories have at least one person comfortable using a web dashboard (the Production Manager role), and that person typically has a smartphone available on the floor.
- PO files arrive in a reasonably consistent Excel structure per factory (the import feature targets the common case; manual entry remains available as a fallback for inconsistent or non-Excel POs).

## 9. Risks

- **Adoption risk**: factory staff may default back to WhatsApp out of habit. Mitigation: Phase 2 WhatsApp integration meets them halfway instead of fighting the habit.
- **Payment friction**: USD-only billing may not suit every factory. Mitigation: manual bank transfer/JazzCash fallback for early pilots, documented honestly rather than over-engineered before there's demand.
- **Single point of data entry**: if the Production Manager doesn't log progress promptly, the buyer view becomes stale and trust drops. Mitigation: keep progress logging to a quick quantity-entry action, not a long form.
- **PO import variability**: real PO Excel files won't all share one exact layout. Mitigation: start with parsing logic tuned to the founder's own SMK Sons / known pilot factories' PO formats, treat broader format flexibility as a post-launch refinement rather than a v1 blocker.
- **Data-integrity risk specific to quantity tracking**: a logging error (e.g. logging more units into Stitching than have been logged into Cutting) corrupts the unit-level progress picture. Mitigation: server-side validation rejecting any logged quantity that exceeds the line item's total or the previous stage's cumulative quantity (see Security Concerns doc).

## 10. Open Questions

- Should Buyer accounts support multiple orders across multiple factories (a buyer working with several suppliers), or stay scoped to one factory per invite link for v1?
- Does the Owner role need to see profitability/cost data per order, or is this purely operational tracking for v1?
- Should "Confirmed & Sourcing" ever be explicitly logged with its own timestamp/user (useful for an audit trail of when sourcing actually finished), or is it sufficient to treat it as the implicit, unlogged remainder of a line item's total quantity?